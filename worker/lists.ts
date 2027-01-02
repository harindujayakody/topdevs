import { github, placeholder, type Env } from "./github";
import { today, weeks, weekStart } from "./weeks";
import type { Source } from "./saved";
import { limit, RULES, weekFrom } from "../app/points";

const field = (name: string) => `(d.profile->>'${name}')`;
const DORMANT = "json_extract(d.profile,'$.dormant') IS";
const PERSON =
  "'login',d.login,'id',d.gid,'name',d.profile->>'name','languages',json(coalesce(d.profile->'top_languages','[]')),'verified',d.source='joined'";
const counted = (r: (typeof RULES)[number], week: string) =>
  limit(r, week) ? `min(t.${r.key},${limit(r, week)})` : `t.${r.key}`;
const ZEROS = JSON.stringify(RULES.map(() => 0));
// Everyone who isn't dormant, with this week's race. Only people with points in either week are ranked, and every join is
// on an index: D1 counts each row it touches, and a window function or a join on a subquery over everyone touches far more.
// SQLite builds the JSON as text: parsing thousands of people here would exceed the CPU limit.
const LISTED = `d.login NOT LIKE '${placeholder}%' AND ${DORMANT} NOT 1`;
function ranking(now: number) {
  const week = weekStart(now);
  const last = weekStart(now, 1);
  const people = (place: string, was: string, from: string, more = "") => ({
    person: `json_object(${PERSON},'points',coalesce(t.points,0),${RULES.map(({ key }) => `'${key}',coalesce(t.${key},0)`).join()},
'counted',json(iif(t.gid IS NULL,'${ZEROS}',json_array(${RULES.map((r) => counted(r, week)).join()}))),'gained',iif(t.day='${today(now)}',max(t.points-t.start,0),0),
'race',json_array(coalesce(t.points,0),coalesce(l.points,0)),'rank',${place},'was',${was}${more})`,
    from: `FROM ${from} LEFT JOIN weekly t ON t.week='${week}' AND t.gid=d.gid LEFT JOIN weekly l ON l.week='${last}' AND l.gid=d.gid WHERE ${LISTED}`,
  });
  const rest = people("0", "NULL", "developers d");
  rest.from += " AND coalesce(t.points,0)=0 AND coalesce(l.points,0)=0";
  return {
    places: `WITH p AS MATERIALIZED(
SELECT gid,max(iif(week='${week}',place,0)) place,max(iif(week='${last}',place,0)) was FROM (
SELECT w.week,w.gid,row_number() OVER (PARTITION BY w.week ORDER BY w.points DESC,w.prs DESC,w.commits DESC,w.gid) place
FROM weekly w CROSS JOIN developers d ON d.gid=w.gid WHERE w.week IN ('${week}','${last}') AND w.points>0 AND (w.week='${last}' OR ${LISTED})) GROUP BY gid)`,
    // Anyone with points in either week, then everyone else.
    racing: people(
      "p.place",
      "iif(p.place,nullif(p.was,0),NULL)",
      "p CROSS JOIN developers d ON d.gid=p.gid",
      `,'today',iif(t.day='${today(now)}' AND t.began IS NOT NULL,json_array(${["commits", "prs", "issues", "reviews"].map((key, i) => `max(t.${key}-(t.began->>${i}),0)`).join()}),NULL)`,
    ),
    rest,
  };
}

export async function board(e: Env, ready: boolean, now = Date.now()) {
  const { places, racing, rest } = ranking(now);
  const [top, totals] = await e.DB.batch<Record<string, string | number | null>>([
    e.DB.prepare(
      `${places} SELECT json_group_array(json(person)) people FROM (SELECT * FROM (SELECT ${racing.person} person ${racing.from} ORDER BY p.place=0,p.place LIMIT 100) UNION ALL SELECT * FROM (SELECT ${rest.person} ${rest.from} ORDER BY d.rowid LIMIT 100) LIMIT 100)`,
    ),
    e.DB.prepare(
      `WITH s AS MATERIALIZED(SELECT count(*) total,count(t.gid) ranked,sum(d.profile IS NULL) pending,max(d.updated) updated,group_concat(DISTINCT d.profile->'top_languages') languages
FROM developers d LEFT JOIN weekly t ON t.week=? AND t.gid=d.gid AND t.points>0 WHERE ${LISTED})
SELECT total,ranked,coalesce(pending,0) pending,updated,(SELECT json_group_array(value) FROM (SELECT DISTINCT l.value FROM json_each('['||coalesce(s.languages,'')||']') k,json_each(k.value) l ORDER BY 1)) languages FROM s`,
    ).bind(weekStart(now)),
  ]);
  const row = totals.results[0];
  return `{"ready":${ready},"ranked":${row.ranked},"total":${row.total},"pending":${row.pending},"updated":${JSON.stringify(row.updated)},"languages":${row.languages},"people":${top.results[0].people}}`;
}

// In parts, as one D1 value cannot exceed 2 MB.
export const join = (parts: string[]) => `{"people":[${parts.join()}]}`;
export function everyone(now = Date.now()): Source {
  const { places, racing, rest } = ranking(now);
  return {
    sql: `${places} SELECT 1+p.place/1000 part,group_concat(${racing.person} ORDER BY p.place=0,p.place) body ${racing.from} GROUP BY 1
UNION ALL SELECT 1000+d.rowid/1000,group_concat(${rest.person}) ${rest.from} GROUP BY 1`,
  };
}
export const dormant = (): Source => ({
  sql: `SELECT 1+d.rowid/1000 part,group_concat(json_object(${PERSON},'rank',0,'dormant',json('true'),'commits',${field("commits_this_year")},'prs',${field("prs_this_year")},'stars',${field("total_stars")},'followers',${field("followers")})) body
FROM developers d WHERE d.login NOT LIKE '${placeholder}%' AND ${DORMANT} 1 GROUP BY 1`,
});

// Whoever joined with GitHub in the last 30 days, newest first. The page adds their place and points from the full list.
export async function members(e: Env, now = Date.now()) {
  const part = await e.DB.prepare(
    `SELECT group_concat(person) part FROM (SELECT json_object(${PERSON},'dormant',json(iif(${DORMANT} 1,'true','false')),'joined',a.createdAt) person FROM account a JOIN developers d ON d.gid=a.accountId WHERE a.providerId='github' AND d.source='joined' AND a.createdAt>? ORDER BY a.createdAt DESC LIMIT 100)`,
  )
    .bind(now - 30 * 864e5)
    .first<string>("part");
  return join(part ? [part] : []);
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
  const part = await e.DB.prepare(
    `SELECT group_concat(json_object(${PERSON},'dormant',json(iif(${DORMANT} 1,'true','false')),${Object.entries(
      RECORDS,
    )
      .map(([key, sql]) => `'${key}',${sql}`)
      .join()}) ORDER BY ${RECORDS.commits} DESC,d.rowid) part FROM developers d WHERE ${Object.values(
      RECORDS,
    )
      .map(
        (sql) =>
          `d.rowid IN (SELECT d.rowid FROM developers d WHERE d.profile IS NOT NULL AND d.login NOT LIKE '${placeholder}%' ORDER BY ${sql} DESC,${RECORDS.commits} DESC,d.rowid LIMIT 100)`,
      )
      .join(" OR ")}`,
  ).first<string>("part");
  return join(part ? [part] : []);
}

// The most starred projects, as many per person as make it.
export async function projects(e: Env) {
  const { results } = await e.DB.prepare(
    `SELECT json_patch(json_object(${PERSON}),r.value) part FROM developers d,json_each(d.repos) r WHERE d.login NOT LIKE '${placeholder}%' ORDER BY r.value->>'stars' DESC,d.rowid,r.key LIMIT 100`,
  ).all<{ part: string }>();
  return join(results.map((r) => r.part));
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
    `## Top 10 this week\n\nWeek of ${weekFrom(week)}, still running. Updated ${new Date(now).toISOString().slice(0, 16)}Z.\n\n${top(people)}`,
    ...past.map(
      (w) =>
        `## Winners, week of ${weekFrom(w.week as string)}\n\n${top(w.people)}`,
    ),
  ].join("\n\n") + "\n";
}
