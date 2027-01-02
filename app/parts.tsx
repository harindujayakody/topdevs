"use client";
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  CircleDot,
  MessageSquareCode,
  Flame,
  GitCommitHorizontal,
  GitPullRequest,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import {
  number,
  read,
  readCalendar,
  weekEnd,
  type Activity,
  type Entry,
} from "./data";
import { COLORS } from "./languages";
import { SRI_LANKA, weekFrom } from "./points";

export function Avatar({
  p,
  className,
  size = 80,
}: {
  p: Entry;
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={cn(
        "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-foreground",
        className,
      )}
    >
      {p.login[0].toUpperCase()}
      <img
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full object-cover"
        onError={(e) => e.currentTarget.remove()}
        src={
          p.id
            ? `https://avatars.githubusercontent.com/u/${p.id}?s=${size}&v=4`
            : `https://github.com/${p.login}.png?size=${size}`
        }
      />
    </span>
  );
}
// The tick for people who signed in with GitHub. It takes the size of the text around it.
export function Verified({ p }: { p: Entry }) {
  if (!p.verified) return null;
  return (
    <span
      title="Verified: joined with GitHub"
      className="ml-1 inline-block shrink-0 align-[-0.15em]"
    >
      <BadgeCheck
        aria-hidden
        className="size-[1.1em] fill-(--ring) stroke-card in-[.metal]:stroke-(--metal)"
      />
      <span className="sr-only"> (verified)</span>
    </span>
  );
}
// Places gained or lost. On metal it sits on an ink chip so the colours stay readable.
export function Move({
  now,
  was,
  solid,
}: {
  now?: number;
  was?: number | null;
  solid?: boolean;
}) {
  if (!was || !now || was === now) return null;
  const by = was - now;
  const Icon = by > 0 ? ArrowUp : ArrowDown;
  return (
    <span
      className={cn(
        "inline-flex h-5.5 items-center gap-0.5 rounded-full px-2 font-mono text-xs font-bold",
        solid
          ? by > 0
            ? "bg-ink text-[#56d364]"
            : "bg-ink text-[#ff9b94]"
          : by > 0
            ? "bg-up/15 text-up"
            : "bg-down/15 text-down",
      )}
    >
      <Icon className="size-3.5" strokeWidth={3} aria-hidden />
      <span className="sr-only">{by > 0 ? "Up" : "Down"} </span>
      {Math.abs(by)}
      <span className="sr-only">
        {" "}
        {Math.abs(by) === 1 ? "place" : "places"}
      </span>
    </span>
  );
}
const work = [
  ["commits", "commits", GitCommitHorizontal],
  ["prs", "pull requests", GitPullRequest],
  ["issues", "issues", CircleDot],
  ["reviews", "code reviews", MessageSquareCode],
  ["streak", "streak points", Flame],
] as const;
// What earned a week's points.
export function Gains({ p, className }: { p: Entry; className?: string }) {
  if (work.every(([key]) => read(p, key) == null)) return null;
  if (!work.some(([key]) => read(p, key)))
    return <span className="text-muted-foreground">No activity yet</span>;
  return (
    <span className={cn("inline-flex flex-wrap gap-x-3 gap-y-1", className)}>
      {work.map(
        ([key, label, Icon]) =>
          !!read(p, key) && (
            <span key={label} className="inline-flex items-center gap-1">
              <Icon className="size-4 text-muted-foreground" aria-hidden />
              <span className="font-mono">
                {key === "streak" && "+"}
                {number(read(p, key)!)}
              </span>
              <span className="sr-only">{label}</span>
            </span>
          ),
      )}
    </span>
  );
}
// Progress against the person's own last week. Empty until there is one to compare with.
export function Progress({ race }: { race?: Entry["race"] }) {
  if (!race?.[1]) return null;
  const by = race[0] - race[1];
  return by > 0 ? (
    <span className="font-medium text-up">
      <span className="font-mono">{number(by)}</span> more than last week
    </span>
  ) : (
    <span className="text-muted-foreground">
      {by ? (
        <>
          <span className="font-mono">{number(-by)}</span> to match last week
        </>
      ) : (
        "Level with last week"
      )}
    </span>
  );
}
export function Language({ name }: { name?: string }) {
  if (!name) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-2 text-sm">
      <span
        aria-hidden
        className="size-3 shrink-0 rounded-full ring-1 ring-current/30"
        style={{ background: COLORS[name] || "var(--muted-foreground)" }}
      />
      <span className="truncate">{name}</span>
    </span>
  );
}
export function DormantTag() {
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Dormant
    </Badge>
  );
}
// A year of contributions, shaded against the person's own busiest days as GitHub does.
export function Graph({
  activity,
  className,
  onDay,
}: {
  activity: Activity | null | "failed";
  className?: string;
  // Called with the day under the pointer.
  onDay?: (day: { count: number; date: Date } | null) => void;
}) {
  const ok = activity && activity !== "failed";
  const calendar = ok ? readCalendar(activity.calendar).days : [];
  const days = ok ? calendar.map((d) => d.count) : Array<number>(371).fill(0);
  const active = days.filter(Boolean).sort((a, b) => a - b);
  const cut = [0.25, 0.5, 0.75].map(
    (q) => active[Math.floor(active.length * q)],
  );
  // A first week that starts midweek still lines up by weekday.
  const skip = ok
    ? new Date(activity.calendar.weeks[0]?.firstDay ?? 0).getUTCDay()
    : 0;
  // One shape per shade, as a square per day would be 371 elements for each graph.
  const shades = ["", "", "", "", ""];
  days.forEach((n, i) => {
    const at = i + skip;
    shades[n ? 1 + cut.filter((c) => n > c).length : 0] +=
      `M${Math.floor(at / 7) * 10 + 1} ${(at % 7) * 10}h6l1 1v6l-1 1h-6l-1-1v-6z`;
  });
  const width = Math.ceil((days.length + skip) / 7) * 10 - 2;
  function find(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const week = Math.floor(
      ((e.clientX - box.left) / box.width) * (width / 10),
    );
    const weekday = Math.floor(((e.clientY - box.top) / box.height) * 6.8);
    onDay?.(calendar[week * 7 + weekday - skip] || null);
  }
  return (
    <svg
      viewBox={`0 0 ${width} 68`}
      className={cn("block w-full", !activity && "animate-pulse", className)}
      role="img"
      onPointerMove={onDay && find}
      onPointerDown={onDay && find}
      onPointerLeave={onDay && (() => onDay(null))}
      aria-label={
        ok
          ? `${number(activity.calendar.totalContributions)} contributions in the past year`
          : "Contribution graph not loaded"
      }
    >
      {shades.map((d, i) => (
        <path key={i} d={d} fill={`var(--heat-${i})`} />
      ))}
    </svg>
  );
}
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function WeekClock() {
  const [now, tick] = useState(0);
  useEffect(() => {
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = now ? Math.floor((weekEnd(now) - now) / 1000) : 0;
  const end = weekEnd(now) + SRI_LANKA;
  const from = weekFrom(new Date(end - 7 * 864e5).toISOString().slice(0, 10));
  const length = Math.round((end - Date.parse(from)) / 864e5);
  const passed = now ? length - left / 86400 : 0;
  const two = (n: number) => (now ? String(n).padStart(2, "0") : "––");
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 lg:block lg:w-88">
      <p className="text-sm text-muted-foreground">
        <span className="max-sm:hidden">This week ends </span>
        <span className="sm:hidden">Ends </span>Sunday, 11:59 PM
        <span className="max-sm:hidden"> Sri Lanka time</span>
      </p>
      <p
        role="timer"
        aria-label="Time left this week"
        className="flex items-baseline font-mono text-2xl font-extrabold tabular-nums lg:mt-1 lg:text-4xl"
      >
        {two(Math.floor(left / 86400))}
        <span className="mr-2 text-base lg:mr-3 lg:text-xl text-muted-foreground">
          d
        </span>
        {two(Math.floor(left / 3600) % 24)}
        <span className="text-muted-foreground">:</span>
        {two(Math.floor(left / 60) % 60)}
        <span className="text-muted-foreground">:</span>
        {two(left % 60)}
      </p>
      <div aria-hidden className="mt-2 flex w-full gap-1.5 lg:mt-3">
        {weekdays.slice(7 - length).map((day, i) => {
          const part = Math.min(1, Math.max(0, passed - i)) * 100;
          return (
            <span key={i} className="flex-1 text-center">
              <span
                className="block h-2.5 rounded-sm lg:h-5"
                style={{
                  background: `linear-gradient(90deg,var(--heat-${part < 100 ? 4 : 3}) ${part}%,var(--heat-0) ${part}%)`,
                }}
              />
              <span className="mt-1 block text-xs text-muted-foreground max-lg:hidden">
                {day}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
// Half a laurel wreath; mirror it for the other side.
export function Laurel({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 30 60"
      className={className}
      aria-hidden
      fill="currentColor"
    >
      <path
        d="M27 57C12 50 5 36 9 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {[
        [9, 7, -5],
        [5, 17, -32],
        [13, 16, 28],
        [4, 28, -42],
        [13, 27, 18],
        [7, 39, -55],
        [16, 37, 6],
        [13, 49, -68],
        [22, 46, -8],
      ].map(([x, y, turn]) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx="2.6"
          ry="6"
          transform={`rotate(${turn} ${x} ${y})`}
        />
      ))}
    </svg>
  );
}
