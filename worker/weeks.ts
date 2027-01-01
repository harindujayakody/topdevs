import { claim, github, SCORE, type Env } from "./github";

const DAY = 86_400_000;
// A week runs Monday 05:30 to Monday 05:30 in Sri Lanka, which is Monday 00:00 UTC.
export function weekStart(now: number, back = 0) {
  const day = Math.floor(now / DAY);
  // 1970-01-01 was a Thursday.
  return new Date((day - ((day + 3) % 7) - back * 7) * DAY)
    .toISOString()
    .slice(0, 10);
}
// Fewer people per request after each failure, as GitHub rejects heavy batches.
const SIZES = [40, 10, 3, 1];
type Row = { row: number; login: string; gid: string };
type Count = { gid: string; commits: number; prs: number; issues: number };

// shortcut: ignored_repos are not excluded here, the caps limit what they can add.
async function fetchCounts(e: Env, week: string, rows: Row[]) {
  const end = new Date(Date.parse(week) + 7 * DAY - 1000).toISOString();
  const result = await github(
    e,
    `query($from:DateTime!,$to:DateTime!){${rows
      .map(
        (r, i) =>
          `u${i}:user(login:${JSON.stringify(r.login)}){databaseId contributionsCollection(from:$from,to:$to){totalCommitContributions totalPullRequestContributions totalIssueContributions}}`,
      )
      .join(" ")}}`,
    { from: week + "T00:00:00Z", to: end },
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
    counts.push({
      gid: r.gid,
      commits: c.totalCommitContributions,
      prs: c.totalPullRequestContributions,
      issues: c.totalIssueContributions,
    });
  });
  return { counts, missing };
}

export async function countWeek(e: Env, now = Date.now()) {
  const last = weekStart(now, 1);
  const opened = await e.DB.prepare("INSERT OR IGNORE INTO weeks(week) VALUES(?)")
    .bind(last)
    .run();
  // A new week has begun, so remember where everyone stood.
  if (opened.meta.changes)
    await e.DB.prepare(
      `UPDATE developers SET was=(SELECT place FROM (SELECT gid,row_number() OVER (ORDER BY ${SCORE} DESC,rowid) place FROM developers WHERE profile IS NOT NULL AND json_extract(profile,'$.dormant') IS NOT 1) ranked WHERE ranked.gid=developers.gid)`,
    ).run();
  // Finish ended weeks first, newest first, then keep the running week fresh.
  const state = (await e.DB.prepare(
    "SELECT week,after,tries FROM weeks WHERE winners IS NULL AND (week='live' OR week>=?) ORDER BY week='live',week DESC LIMIT 1",
  )
    .bind(weekStart(now, 4))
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
        "UPDATE weeks SET winners=(SELECT json_group_array(json_object('gid',gid,'points',points,'commits',commits,'prs',prs,'issues',issues)) FROM (SELECT * FROM weekly WHERE week=?1 ORDER BY points DESC,prs DESC,commits DESC,gid LIMIT 10)) WHERE week=?1 AND winners IS NULL",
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
    await e.DB.batch([
      e.DB.prepare(
        `INSERT INTO weekly(week,gid,commits,prs,issues,points)
SELECT ?1,gid,commits,prs,issues,points FROM (SELECT value->>'gid' gid,value->>'commits' commits,value->>'prs' prs,value->>'issues' issues,min(value->>'commits',200)*3+min(value->>'prs',50)*5+(value->>'issues')*2 points FROM json_each(?2)) WHERE points>0
ON CONFLICT(week,gid) DO UPDATE SET commits=excluded.commits,prs=excluded.prs,issues=excluded.issues,points=excluded.points
WHERE commits<>excluded.commits OR prs<>excluded.prs OR issues<>excluded.issues`,
      ).bind(week, JSON.stringify(counts)),
      move(next, 0),
    ]);
  } catch (error) {
    console.error(error);
    // One person who keeps failing must not hold up everyone else's week.
    await (state.tries < SIZES.length
      ? move(state.after, state.tries + 1)
      : move(next, 0)
    ).run();
  }
}

export async function weeks(e: Env, now = Date.now()) {
  const week = weekStart(now);
  const person =
    "d.login,d.profile->>'name' name,d.profile->>'avatar_url' avatar_url";
  const [current, past] = await e.DB.batch<Record<string, unknown>>([
    e.DB.prepare(
      `SELECT ${person},w.commits,w.prs,w.issues,w.points,p.place was FROM (SELECT * FROM weekly WHERE week=?1 ORDER BY points DESC,prs DESC,commits DESC,gid LIMIT 100) w JOIN developers d ON d.gid=w.gid LEFT JOIN (SELECT gid,row_number() OVER (ORDER BY points DESC,prs DESC,commits DESC,gid) place FROM weekly WHERE week=?2) p ON p.gid=w.gid ORDER BY w.points DESC,w.prs DESC,w.commits DESC,w.gid`,
    ).bind(week, weekStart(now, 1)),
    e.DB.prepare(
      `SELECT k.week,${person},w.value->>'points' points,w.value->>'commits' commits,w.value->>'prs' prs,w.value->>'issues' issues FROM weeks k,json_each(k.winners) w JOIN developers d ON d.gid=w.value->>'gid' WHERE k.winners IS NOT NULL AND k.week>=? ORDER BY k.week DESC,w.key`,
    ).bind(weekStart(now, 4)),
  ]);
  const byWeek = new Map<unknown, unknown[]>();
  for (const { week, ...p } of past.results)
    byWeek.set(week, [...(byWeek.get(week) || []), p]);
  return {
    week,
    people: current.results,
    past: [...byWeek].map(([week, people]) => ({ week, people })),
  };
}
