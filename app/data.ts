export const api = process.env.NEXT_PUBLIC_WORKER_URL || "";
export type Person = {
  source?: string;
  dormant?: boolean;
  login: string;
  name?: string | null;
  avatar_url?: string;
  bio?: string | null;
  top_languages?: string[];
  followers?: number;
  commits_this_year?: number;
  prs_this_year?: number;
  issues_this_year?: number;
  total_stars?: number;
  commits_since_january?: number;
  past_commits?: number | null;
  total_prs?: number;
  total_issues?: number;
  was?: number | null;
};
export type Ranked = Person & {
  raw: number;
  score?: number;
  rank: number;
  total_commits?: number;
};
export type Weekly = Pick<Person, "login" | "name" | "avatar_url" | "was"> & {
  commits: number;
  prs: number;
  issues: number;
  points: number;
};
export type Weeks = {
  week: string;
  people: Weekly[];
  past: { week: string; people: Weekly[] }[];
};
export type Calendar = {
  totalContributions: number;
  weeks: {
    firstDay: string;
    contributionDays: { contributionCount: number }[];
  }[];
};
const DAY = 86_400_000;
export const number = (n: number) => n.toLocaleString("en-US");

// Keep in step with SCORE in worker/github.ts.
function raw(p: Person) {
  return (
    (p.commits_this_year || 0) * 3 +
    (p.prs_this_year || 0) * 5 +
    (p.issues_this_year || 0) * 2 +
    (p.total_stars || 0) * 4 +
    (p.followers || 0)
  );
}
// Active people with stats come first and are the only ones with a rank.
export function rankPeople(people: Person[]): Ranked[] {
  const scored = people.map((p) => ({ ...p, raw: raw(p) }));
  const counts = (p: Person) => !p.dormant && p.commits_this_year != null;
  const max = Math.max(1, ...scored.filter(counts).map((p) => p.raw));
  return scored
    .sort((a, b) => Number(counts(b)) - Number(counts(a)) || b.raw - a.raw)
    .map((p, i) => ({
      ...p,
      rank: counts(p) ? i + 1 : 0,
      score:
        p.commits_this_year == null
          ? undefined
          : Math.min(1000, Math.round((p.raw * 1000) / max)),
      total_commits:
        p.past_commits == null
          ? undefined
          : p.past_commits + (p.commits_since_january || 0),
    }));
}
// Weeks turn over on Monday 05:30 in Sri Lanka, which is Monday 00:00 UTC.
export function weekEnd(now: number) {
  const day = Math.floor(now / DAY);
  return (day - ((day + 3) % 7) + 7) * DAY;
}
export function weekLabel(week: string) {
  const day = (ms: number) =>
    new Date(ms).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const start = Date.parse(week);
  return day(start) + " – " + day(start + 6 * DAY);
}
export function readCalendar(c: Calendar) {
  const days = c.weeks.flatMap((w) =>
    w.contributionDays.map((d, i) => ({
      count: d.contributionCount,
      date: new Date(Date.parse(w.firstDay) + i * DAY),
    })),
  );
  let streak = 0;
  let run = 0;
  const weekdays = new Map<string, number>();
  const months = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, n: number) =>
    m.set(k, (m.get(k) || 0) + n);
  for (const { count, date } of days) {
    run = count ? run + 1 : 0;
    streak = Math.max(streak, run);
    const name = (o: Intl.DateTimeFormatOptions) =>
      date.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
    add(weekdays, name({ weekday: "long" }), count);
    add(months, name({ month: "long", year: "numeric" }), count);
  }
  const best = (m: Map<string, number>) =>
    c.totalContributions
      ? [...m].sort((a, b) => b[1] - a[1])[0][0]
      : "None yet";
  return { days, streak, weekday: best(weekdays), month: best(months) };
}
