import { github, placeholder, type Env } from "./github";
import { today, weeks, weekStart } from "./weeks";
import { RULES, weekFrom } from "../app/points";

const field = (name: string) => `(d.profile->>'${name}')`;
const DORMANT = "json_extract(d.profile,'$.dormant') IS";
const PERSON =
  "'login',d.login,'id',d.gid,'name',d.profile->>'name','languages',json(coalesce(d.profile->'top_languages','[]')),'verified',d.source='joined'";
const counted = ({ key, max }: (typeof RULES)[number]) =>
  max ? `min(${key},${max})` : key;
const ZEROS = JSON.stringify(RULES.map(() => 0));
const ORDER = "points DESC,prs DESC,commits DESC,gid";
// This week's race. ?1 is this week, ?2 last week and ?3 today.
// SQLite builds the JSON as text: parsing thousands of people here would exceed the CPU limit.
const RANKING = `WITH l AS MATERIALIZED(SELECT gid,points,row_number() OVER (ORDER BY ${ORDER}) place FROM weekly WHERE week=?2
),s AS MATERIALIZED(
SELECT d.gid,d.updated,d.profile IS NOT NULL ready,d.profile->'top_languages' languages,
coalesce(t.points,0) points,coalesce(t.prs,0) prs,coalesce(t.commits,0) commits,l.place was,
json_object(${PERSON},'points',coalesce(t.points,0),${RULES.map(({ key }) => `'${key}',coalesce(t.${key},0)`).join()},
'counted',json(iif(t.gid IS NULL,'${ZEROS}',json_array(${RULES.map(counted).join()}))),'gained',iif(t.day=?3,max(t.points-t.start,0),0),'race',json_array(coalesce(t.points,0),coalesce(l.points,0))) person
FROM developers d LEFT JOIN weekly t ON t.week=?1 AND t.gid=d.gid LEFT JOIN l ON l.gid=d.gid WHERE d.login NOT LIKE '${placeholder}%' AND ${DORMANT} NOT 1
),r AS MATERIALIZED(SELECT *,row_number() OVER (ORDER BY ${ORDER}) place FROM s),
j AS (SELECT place,json_set(person,'$.rank',iif(points>0,place,0),'$.was',iif(points>0,was,NULL)) person FROM r ORDER BY place)`;
const ranking = (e: Env, sql: string, now: number) =>
  e.DB.prepare(`${RANKING} ${sql}`).bind(
    weekStart(now),
    weekStart(now, 1),
    today(now),
  );

export async function board(e: Env, ready: boolean, now = Date.now()) {
  const row = (await ranking(
    e,
    `SELECT (SELECT json_group_array(json(person)) FROM (SELECT person FROM j LIMIT 100)) people,
(SELECT count(*) FROM s WHERE points>0) ranked,(SELECT count(*) FROM s) total,(SELECT count(*) FROM s WHERE NOT ready) pending,(SELECT max(updated) FROM s) updated,
(SELECT json_group_array(value) FROM (SELECT DISTINCT l.value FROM s,json_each(s.languages) l ORDER BY 1)) languages`,
    now,
  ).first<Record<string, string | number | null>>())!;
  return `{"ready":${ready},"ranked":${row.ranked},"total":${row.total},"pending":${row.pending},"updated":${JSON.stringify(row.updated)},"languages":${row.languages},"people":${row.people}}`;
}

// In parts, as one D1 value cannot exceed 2 MB.
const join = (parts: { part: string }[]) =>
  `{"people":[${parts.map((r) => r.part).join()}]}`;
export async function everyone(e: Env) {
  const { results } = await ranking(
    e,
    "SELECT group_concat(person ORDER BY place) part FROM j GROUP BY place/1000 ORDER BY place/1000",
    Date.now(),
  ).all<{ part: string }>();
  return join(results);
}
export async function dormant(e: Env) {
  const { results } = await e.DB.prepare(
    `SELECT group_concat(json_object(${PERSON},'rank',0,'dormant',json('true'),'commits',${field("commits_this_year")},'prs',${field("prs_this_year")},'stars',${field("total_stars")},'followers',${field("followers")})) part
FROM developers d WHERE d.login NOT LIKE '${placeholder}%' AND ${DORMANT} 1 GROUP BY d.rowid/1000`,
  ).all<{ part: string }>();
  return join(results);
}

// Equal numbers go to whoever has more lifetime commits, here and through the row order.
// Everyone in the top 100 of at least one lifetime total or streak, dormant people included.
const RECORDS = {
  commits: "d.past_commits+(d.profile->>'commits_since_january')",
  prs: "(d.profile->>'total_prs')",
  issues: "(d.profile->>'total_issues')",
  stars: field("total_stars"),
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

// The most starred projects, as many per person as make it.
export async function projects(e: Env) {
  const { results } = await e.DB.prepare(
    `SELECT json_patch(json_object(${PERSON}),r.value) part FROM developers d,json_each(d.repos) r WHERE d.login NOT LIKE '${placeholder}%' ORDER BY r.value->>'stars' DESC,d.rowid,r.key LIMIT 100`,
  ).all<{ part: string }>();
  return join(results);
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
    "query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{firstDay contributionDays{contributionCount}}}} repositories(first:5,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,orderBy:{field:STARGAZERS,direction:DESC}){nodes{name description stargazerCount primaryLanguage{name}}}}}",
    { login },
  );
  const calendar =
    result.data?.user?.contributionsCollection.contributionCalendar;
  const repos = result.data?.user?.repositories.nodes
    .filter((r: any) => r.stargazerCount)
    .map((r: any) => ({
      repo: r.name,
      stars: r.stargazerCount,
      language: r.primaryLanguage?.name,
      about: r.description,
    }));
  return { ...row, calendar, repos };
}

// public/llms.txt, followed by the current leaders. Handles only, as anyone can write anything in a display name.
export async function llms(e: Env, now = Date.now()) {
  const base = await e.ASSETS.fetch("https://assets.local/llms.txt");
  if (!base.ok) throw Error("llms.txt is missing");
  const { week, people, past } = await weeks(e, now);
  const top = (list: unknown[]) =>
    (list as { login: string; points: number; languages: string[] }[])
      .slice(0, 10)
      .map(
        (p, i) =>
          `${i + 1}. [${p.login}](https://github.com/${p.login}): ${p.points} points${p.languages[0] ? ", mostly " + p.languages[0] : ""}`,
      )
      .join("\n") || "Nobody has points yet.";
  return [
    (await base.text()).trim(),
    `## Best Sri Lankan developers this week\n\nWeek of ${weekFrom(week)}, still running. Updated ${new Date(now).toISOString().slice(0, 16)}Z.\n\n${top(people)}`,
    ...past.map(
      (w) =>
        `## Winners, week of ${weekFrom(w.week as string)}\n\n${top(w.people)}`,
    ),
  ].join("\n\n") + "\n";
}
