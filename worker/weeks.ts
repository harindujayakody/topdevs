import { claim, github, type Env } from "./github";
import {
  FIRST_WEEK,
  score,
  SRI_LANKA,
  streakPoints,
  weekFrom,
  type Work,
} from "../app/points";

const DAY = 86_400_000;
// The Monday, in Sri Lanka's calendar, of the week that holds `now`.
export function weekStart(now: number, back = 0) {
  const day = Math.floor((now + SRI_LANKA) / DAY);
  // 1970-01-01 was a Thursday.
  return new Date((day - ((day + 3) % 7) - back * 7) * DAY)
    .toISOString()
    .slice(0, 10);
}
// Four finished weeks are kept, but nothing from before the first race.
const oldest = (now: number) =>
  weekStart(now, 4) > FIRST_WEEK ? weekStart(now, 4) : FIRST_WEEK;
// Fewer people per request after each failure, as GitHub rejects heavy batches.
const SIZES = [40, 10, 3, 1];
type Row = { row: number; login: string; gid: string };
type Count = Work & { gid: string; points: number };

// shortcut: ignored_repos are not excluded here, the caps limit what they can add.
async function fetchCounts(e: Env, week: string, rows: Row[]) {
  const sunday = new Date(Date.parse(week) + 6 * DAY)
    .toISOString()
    .slice(0, 10);
  const result = await github(
    e,
    `query($from:DateTime!,$to:DateTime!){${rows
      .map(
        (r, i) =>
          `u${i}:user(login:${JSON.stringify(r.login)}){databaseId contributionsCollection(from:$from,to:$to){totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions contributionCalendar{weeks{contributionDays{contributionCount}}}}}`,
      )
      .join(" ")}}`,
    {
      from: weekFrom(week) + "T00:00:00+05:30",
      to: sunday + "T23:59:59+05:30",
    },
  );
  if (
    !result.data ||
    result.errors?.some((x: { type: string }) => x.type !== "NOT_FOUND")
  )
    throw Error("GitHub week data unavailable");
  const counts: Count[] = [];
  const missing: Row[] = [];
  rows.forEach((r, i) => {
    const u = result.data["u" + i];
    if (String(u?.databaseId) !== r.gid) return missing.push(r);
    const c = u.contributionsCollection;
    const work: Work = {
      commits: c.totalCommitContributions,
      prs: c.totalPullRequestContributions,
      issues: c.totalIssueContributions,
      reviews: c.totalPullRequestReviewContributions,
      streak: streakPoints(
        week,
        c.contributionCalendar.weeks.flatMap((w: any) =>
          w.contributionDays.map((day: any) => day.contributionCount),
        ),
      ),
    };
    counts.push({ gid: r.gid, ...work, points: score(week, work).points });
  });
  return { counts, missing };
}

// The date in Sri Lanka.
export const today = (now: number) =>
  new Date(now + SRI_LANKA).toISOString().slice(0, 10);
// `start` is the points someone had when `day` began, and `began` their work, so a list can show what they gained today.
// With `late`, a first count holds earlier days too, so none of it is taken for today's.
// shortcut: work from just before midnight counts as today's if it is first seen after, as everyone is counted about every 1.5 hours.
const save = (e: Env, week: string, counts: Count[], now: number, late = false) =>
  e.DB.prepare(
    `INSERT INTO weekly(week,gid,commits,prs,issues,reviews,streak,points,day,start,began)
SELECT ?1,gid,commits,prs,issues,reviews,streak,points,?3,?4*points,json_array(?4*commits,?4*prs,?4*issues,?4*reviews) FROM (SELECT value->>'gid' gid,value->>'commits' commits,value->>'prs' prs,value->>'issues' issues,value->>'reviews' reviews,value->>'streak' streak,value->>'points' points FROM json_each(?2)) WHERE points>0
ON CONFLICT(week,gid) DO UPDATE SET start=iif(day IS excluded.day,start,points),began=iif(day IS excluded.day,began,json_array(commits,prs,issues,reviews)),day=excluded.day,commits=excluded.commits,prs=excluded.prs,issues=excluded.issues,reviews=excluded.reviews,streak=excluded.streak,points=excluded.points
WHERE commits<>excluded.commits OR prs<>excluded.prs OR issues<>excluded.issues OR reviews<>excluded.reviews OR streak<>excluded.streak`,
  ).bind(week, JSON.stringify(counts), today(now), +late);

// One person's running week, for when they sign in.
export async function countOne(e: Env, login: string, gid: string) {
  const now = Date.now();
  const week = weekStart(now);
  const { counts } = await fetchCounts(e, week, [{ row: 0, login, gid }]);
  await save(e, week, counts, now, true).run();
}

export async function countWeek(e: Env, now = Date.now()) {
  // GitHub counts whole days and dates some work by UTC, so its Sunday ends at 05:30 here.
  // Closing the week after that means nothing falls between two weeks.
  const ended = weekStart(now - SRI_LANKA, 1);
  if (ended >= FIRST_WEEK)
    await e.DB.prepare("INSERT OR IGNORE INTO weeks(week) VALUES(?)")
      .bind(ended)
      .run();
  // Finish ended weeks first, newest first, then keep the running week fresh.
  const state = (await e.DB.prepare(
    "SELECT week,after,tries FROM weeks WHERE winners IS NULL AND (week='live' OR week>=?) ORDER BY week='live',week DESC LIMIT 1",
  )
    .bind(oldest(now))
    .first<{ week: string; after: number; tries: number }>())!;
  const live = state.week === "live";
  const week = live ? weekStart(now) : state.week;
  const { results: rows } = await e.DB.prepare(
    `SELECT rowid row,login,gid FROM developers WHERE rowid>? AND gid IS NOT NULL ${live ? "AND json_extract(profile,'$.dormant') IS NOT 1" : ""} ORDER BY rowid LIMIT ?`,
  )
    .bind(state.after, SIZES[state.tries] ?? 1)
    .all<Row>();
  const move = (after: number, tries: number) =>
    e.DB.prepare("UPDATE weeks SET after=?,tries=? WHERE week=?").bind(
      after,
      tries,
      state.week,
    );
  if (!rows.length) {
    if (live) await move(0, 0).run();
    else
      await e.DB.prepare(
        "UPDATE weeks SET winners=(SELECT json_group_array(json_object('gid',gid,'points',points,'commits',commits,'prs',prs,'issues',issues,'reviews',reviews,'streak',streak)) FROM (SELECT * FROM weekly WHERE week=?1 ORDER BY points DESC,prs DESC,commits DESC,gid LIMIT 10)) WHERE week=?1 AND winners IS NULL",
      )
        .bind(week)
        .run();
    return;
  }
  const next = rows[rows.length - 1].row;
  try {
    const { counts, missing } = await fetchCounts(e, week, rows);
    if (!live && missing.length) {
      // Renamed since their last refresh: find the new handle before the week is final.
      const found: Row[] = [];
      for (const r of missing.slice(0, 10))
        await claim(e, r.gid).then(
          (login) => found.push({ ...r, login }),
          () => {},
        );
      if (found.length)
        counts.push(...(await fetchCounts(e, week, found)).counts);
    }
    await e.DB.batch([save(e, week, counts, now), move(next, 0)]);
  } catch (error) {
    console.error(error);
    // One person who keeps failing must not hold up everyone else's week.
    await (
      state.tries < SIZES.length
        ? move(state.after, state.tries + 1)
        : move(next, 0)
    ).run();
  }
}

export async function weeks(e: Env, now = Date.now()) {
  const week = weekStart(now);
  const person =
    "d.login,d.gid id,d.profile->>'name' name,d.profile->'top_languages' languages,d.source='joined' verified";
  const [current, past] = await e.DB.batch<Record<string, unknown>>([
    e.DB.prepare(
      `SELECT ${person},w.commits,w.prs,w.issues,w.reviews,w.streak,w.points,p.place was FROM (SELECT * FROM weekly WHERE week=?1 ORDER BY points DESC,prs DESC,commits DESC,gid LIMIT 100) w JOIN developers d ON d.gid=w.gid LEFT JOIN (SELECT gid,row_number() OVER (ORDER BY points DESC,prs DESC,commits DESC,gid) place FROM weekly WHERE week=?2) p ON p.gid=w.gid ORDER BY w.points DESC,w.prs DESC,w.commits DESC,w.gid`,
    ).bind(week, weekStart(now, 1)),
    e.DB.prepare(
      `SELECT k.week,${person},w.value->>'points' points,w.value->>'commits' commits,w.value->>'prs' prs,w.value->>'issues' issues,coalesce(w.value->>'reviews',0) reviews,coalesce(w.value->>'streak',0) streak FROM weeks k,json_each(k.winners) w JOIN developers d ON d.gid=w.value->>'gid' WHERE k.winners IS NOT NULL AND k.week>=? ORDER BY k.week DESC,w.key`,
    ).bind(oldest(now)),
  ]);
  // D1 returns JSON columns as text.
  for (const p of [...current.results, ...past.results])
    p.languages = JSON.parse((p.languages as string) || "[]");
  const byWeek = new Map<unknown, unknown[]>();
  for (const { week, ...p } of past.results)
    byWeek.set(week, [...(byWeek.get(week) || []), p]);
  return {
    week,
    people: current.results,
    past: [...byWeek].map(([week, people]) => ({ week, people })),
  };
}
