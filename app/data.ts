import { useCallback, useEffect, useState } from "react";
import { number, SRI_LANKA, weekFrom } from "./points";

export const api = process.env.NEXT_PUBLIC_WORKER_URL || "";
// Anyone in any list. Numbers are read by column, as each list carries its own.
export type Entry = {
  login: string;
  id: string | null;
  name?: string | null;
  languages?: string[];
  dormant?: boolean;
  // Joined with GitHub. SQLite sends 1 or 0.
  verified?: number;
  rank?: number;
  was?: number | null;
  // Points earned today.
  gained?: number;
  // Commits, pull requests, issues and reviews added today.
  today?: [number, number, number, number] | null;
  // When someone joined with GitHub, in the list of new members.
  joined?: number;
  // Commits, pull requests, issues, code reviews and streak points, as far as the weekly limits let them count.
  counted?: [number, number, number, number, number];
  // Weekly race points, this week and last.
  race?: [number, number];
};
export type Person = Entry & {
  points?: number;
  commits: number | null;
  prs: number | null;
  issues?: number;
  reviews?: number;
  streak?: number;
};
export type Repo = {
  repo: string;
  stars: number;
  language?: string;
  about?: string | null;
};
export type Project = Entry & Repo;
export type Front = {
  ready: boolean;
  ranked: number;
  total: number;
  pending: number;
  updated: string | null;
  languages: string[];
  people: Person[];
};
export type Weekly = Entry & {
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
  streak: number;
  points: number;
};
export type Weeks = {
  week: string;
  past: { week: string; people: Weekly[] }[];
};
export type Activity = {
  bio: string | null;
  source: string;
  commits: number | null;
  prs: number | null;
  issues: number | null;
  // Missing from copies cached before projects were added.
  repos?: Repo[];
  calendar: {
    totalContributions: number;
    weeks: {
      firstDay: string;
      contributionDays: { contributionCount: number }[];
    }[];
  };
};
export type Column = {
  label: string;
  key: string;
  unit?: string;
  date?: boolean;
};
// The order of `today`.
export const WORK = ["commits", "prs", "issues", "reviews"];
export const read = (row: Entry, key: string) =>
  (row as unknown as Record<string, number | null | undefined>)[key];
export { number };

async function get<T>(path: string, fresh = false): Promise<T> {
  // After joining, skip the copy this browser already has.
  const r = await fetch(api + path, fresh ? { cache: "reload" } : undefined);
  if (!r.ok) throw Error(path);
  return (await r.json()) as T;
}
export { get };

// Loads a list the first time something needs it.
export function useList(path: string, needed: boolean) {
  const [list, set] = useState<Entry[] | null | "failed">(null);
  useEffect(() => {
    if (!needed || list) return;
    get<{ people: Entry[] }>(path).then(
      (d) => set(d.people),
      () => set("failed"),
    );
  }, [path, needed, list]);
  return [list, useCallback(() => set(null), [])] as const;
}
// One request per person per visit, shared by the leader panels and the profile.
const people = new Map<string, Promise<Activity>>();
export function useActivity(login: string) {
  const [activity, set] = useState<Activity | null | "failed">(null);
  useEffect(() => {
    let current = true;
    set(null);
    if (!people.has(login))
      people.set(login, get<Activity>("/api/person/" + login));
    people.get(login)!.then(
      (a) => current && set(a),
      () => {
        people.delete(login);
        if (current) set("failed");
      },
    );
    return () => {
      current = false;
    };
  }, [login]);
  return activity;
}

const DAY = 86_400_000;
// The moment the running week ends: Monday 00:00 in Sri Lanka.
export function weekEnd(now: number) {
  const day = Math.floor((now + SRI_LANKA) / DAY);
  return (day - ((day + 3) % 7) + 7) * DAY - SRI_LANKA;
}
export function weekLabel(week: string) {
  const day = (ms: number) =>
    new Date(ms).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const start = Date.parse(week);
  return day(Date.parse(weekFrom(week))) + " – " + day(start + 6 * DAY);
}
export function readCalendar(c: Activity["calendar"]) {
  const days = c.weeks.flatMap((w) =>
    w.contributionDays.map((d, i) => ({
      count: d.contributionCount,
      date: new Date(Date.parse(w.firstDay) + i * DAY),
    })),
  );
  const weekdays = new Map<string, number>();
  const months = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, n: number) =>
    m.set(k, (m.get(k) || 0) + n);
  for (const { count, date } of days) {
    const name = (o: Intl.DateTimeFormatOptions) =>
      date.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
    add(weekdays, name({ weekday: "long" }), count);
    add(months, name({ month: "long", year: "numeric" }), count);
  }
  const best = (m: Map<string, number>) =>
    c.totalContributions
      ? [...m].sort((a, b) => b[1] - a[1])[0][0]
      : "None yet";
  return { days, weekday: best(weekdays), month: best(months) };
}
