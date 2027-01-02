// The one place for the scoring rule: the Worker scores each week with it and the site explains it.
// `max` is the most that counts per person in a week.
export const RULES = [
  { key: "commits", label: "Commits", each: 3, max: 200 },
  { key: "prs", label: "Pull requests", each: 5, max: 50 },
  { key: "issues", label: "Issues", each: 2, max: 50 },
  { key: "reviews", label: "Code reviews", each: 3, max: 50 },
  // Already in points: see streakPoints.
  { key: "streak", label: "Daily streak", each: 1, max: null },
] as const;

// Each day in a row earns this much more than the day before, starting again every Monday.
export const STREAK_STEP = 5;
// Work past the limits earns 1 point for every 10, up to 50 a week.
export const BONUS = { every: 10, max: 50 };
// The first week with streak points, the issue limit and the bonus.
export const RULES_WEEK = "2027-01-04";
export const limit = (r: (typeof RULES)[number], week: string) =>
  r.key === "issues" && week < RULES_WEEK ? null : r.max;
export type Work = Record<(typeof RULES)[number]["key"], number>;
export function score(week: string, work: Work) {
  let points = 0;
  let extra = 0;
  for (const r of RULES) {
    const n = Math.min(work[r.key], limit(r, week) ?? Infinity);
    points += n * r.each;
    extra += work[r.key] - n;
  }
  const bonus =
    week < RULES_WEEK
      ? 0
      : Math.min(Math.floor(extra / BONUS.every), BONUS.max);
  return { points: points + bonus, bonus };
}
export function streakPoints(week: string, days: number[]) {
  if (week < RULES_WEEK) return 0;
  let run = 0;
  let points = 0;
  for (const n of days) {
    run = n ? run + 1 : 0;
    points += run * STREAK_STEP;
  }
  return points;
}

// Runs of days with a contribution, oldest day first.
export function streaks(days: number[]) {
  let best = 0;
  let run = 0;
  let before = 0;
  // The calendar holds 365 to 371 days depending on the weekday, so count the same span for everyone.
  for (const n of days.slice(-365)) {
    before = run;
    run = n ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Today still has time left, so an empty last day does not end the streak.
  return { best, current: days.at(-1) ? run : before };
}

// Weeks run Monday 00:00 to Sunday 23:59 in Sri Lanka, which is 5 hours 30 minutes ahead of UTC.
export const SRI_LANKA = 5.5 * 3_600_000;
// The first weekly race opened partway through its week, on 31 December 2026.
export const FIRST_WEEK = "2026-12-28";
export const weekFrom = (week: string) =>
  week === FIRST_WEEK ? "2026-12-31" : week;

export const number = (n: number) => n.toLocaleString("en-US");
