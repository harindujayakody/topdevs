import { github, placeholder, type Env } from "./github";
import { weekStart } from "./weeks";
import { RULES } from "../app/points";

const FIELDS = {
  commits: "commits_this_year",
  prs: "prs_this_year",
  issues: "issues_this_year",
  stars: "total_stars",
  followers: "followers",
};
const field = (key: keyof typeof FIELDS) => `(d.profile->>'${FIELDS[key]}')`;
// `before` leaves out this week's activity, which gives the place held when the week began.
const points = (before = false) =>
  RULES.map(({ key, each, max }) => {
    const weekly = key === "commits" || key === "prs" || key === "issues";
    const n =
      before && weekly
        ? `max(0,${field(key)}-coalesce(w.${key},0))`
        : field(key);
    return `min(${n},${max})*${each}`;
  }).join("+");
const DORMANT = "json_extract(d.profile,'$.dormant') IS";
const PERSON =
  "'login',d.login,'id',d.gid,'name',d.profile->>'name','languages',json(coalesce(d.profile->'top_languages','[]'))";
const COUNTS = Object.keys(FIELDS)
  .map((key) => `'${key}',${field(key as keyof typeof FIELDS)}`)
  .join(",");
// SQLite builds the JSON as text: parsing thousands of profiles here would exceed the CPU limit.
const list = (dormant: boolean) => `WITH s AS MATERIALIZED(
SELECT d.rowid id,d.updated,d.profile IS NOT NULL ready,d.profile->'top_languages' languages,${points()} points,${points(true)} old,
json_object(${PERSON},${COUNTS},'points',${points()},'week',json_array(coalesce(w.commits,0),coalesce(w.prs,0),coalesce(w.issues,0)),'race',json_array(coalesce(w.points,0),coalesce(l.points,0)),'gained',(${points()})-(${points(true)})) person
FROM developers d LEFT JOIN weekly w ON w.week=?1 AND w.gid=d.gid LEFT JOIN weekly l ON l.week=?2 AND l.gid=d.gid WHERE d.login NOT LIKE '${placeholder}%' AND ${DORMANT} ${dormant ? "" : "NOT"} 1
),r AS MATERIALIZED(SELECT *,row_number() OVER (ORDER BY points DESC,id) place,row_number() OVER (ORDER BY old DESC,id) was FROM s),
j AS (SELECT place,${dormant ? "json_set(person,'$.rank',0,'$.dormant',json('true'))" : "iif(ready,json_set(person,'$.rank',place,'$.was',was),json_set(person,'$.rank',0))"} person FROM r ORDER BY place)`;

export async function board(e: Env, ready: boolean) {
  const row = (await e.DB.prepare(
    `${list(false)} SELECT (SELECT json_group_array(json(person)) FROM (SELECT person FROM j LIMIT 100)) people,
(SELECT count(*) FROM s WHERE ready) ranked,(SELECT count(*) FROM s WHERE NOT ready) pending,(SELECT max(updated) FROM s) updated,
(SELECT json_group_array(value) FROM (SELECT DISTINCT l.value FROM s,json_each(s.languages) l ORDER BY 1)) languages`,
  )
    .bind(weekStart(Date.now()), weekStart(Date.now(), 1))
    .first<Record<string, string | number | null>>())!;
  return `{"ready":${ready},"ranked":${row.ranked},"pending":${row.pending},"updated":${JSON.stringify(row.updated)},"languages":${row.languages},"people":${row.people}}`;
}

export async function everyone(e: Env, dormant: boolean) {
  // In parts, as one D1 value cannot exceed 2 MB.
  const { results } = await e.DB.prepare(
    `${list(dormant)} SELECT group_concat(person ORDER BY place) part FROM j GROUP BY place/1000 ORDER BY place/1000`,
  )
    .bind(weekStart(Date.now()), weekStart(Date.now(), 1))
    .all<{ part: string }>();
  return `{"people":[${results.map((r) => r.part).join()}]}`;
}

// Equal numbers go to whoever has more lifetime commits, here and through the row order.
// Everyone in the top 100 of at least one lifetime total or streak, dormant people included.
const RECORDS = {
  commits: "d.past_commits+(d.profile->>'commits_since_january')",
  prs: "(d.profile->>'total_prs')",
  issues: "(d.profile->>'total_issues')",
  stars: field("stars"),
  followers: field("followers"),
  best: "(d.profile->>'best_streak')",
  current: "(d.profile->>'current_streak')",
};
export async function records(e: Env) {
  const keys = Object.keys(RECORDS);
  const part = await e.DB.prepare(
    `WITH s AS MATERIALIZED(SELECT json_object(${PERSON},'dormant',json(iif(${DORMANT} 1,'true','false')),${Object.entries(
      RECORDS,
    )
      .map(([key, sql]) => `'${key}',${sql}`)
      .join()}) person,${keys
      .map(
        (key) =>
          `row_number() OVER (ORDER BY ${RECORDS[key as keyof typeof RECORDS]} DESC,${RECORDS.commits} DESC,d.rowid) ${key}`,
      )
      .join()} FROM developers d WHERE d.profile IS NOT NULL AND d.login NOT LIKE '${placeholder}%')
SELECT group_concat(person ORDER BY commits) part FROM s WHERE min(${keys.join()})<=100`,
  ).first<string>("part");
  return `{"people":[${part || ""}]}`;
}

export async function person(e: Env, login: string) {
  const row = await e.DB.prepare(
    `SELECT d.login,d.source,d.profile->>'bio' bio,${Object.entries(RECORDS)
      .map(([key, sql]) => `${sql} ${key}`)
      .join()} FROM developers d WHERE d.login=? AND d.gid IS NOT NULL`,
  )
    .bind(login)
    .first();
  // Exact handles only, so each person has one cached copy and nobody can spend the GitHub quota.
  if (row?.login !== login) return null;
  const result = await github(
    e,
    "query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{firstDay contributionDays{contributionCount}}}}}}",
    { login },
  );
  const calendar =
    result.data?.user?.contributionsCollection.contributionCalendar;
  return { ...row, calendar };
}
