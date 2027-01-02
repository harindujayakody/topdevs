"use client";
import { BadgeCheck, ExternalLink, Star } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  number,
  read,
  readCalendar,
  useActivity,
  type Entry,
  type Person,
} from "./data";
import {
  Avatar,
  DormantTag,
  Gains,
  Graph,
  Language,
  Move,
  Progress,
  Verified,
} from "./parts";
import { RULES, streaks } from "./points";
import { OPT_OUT } from "./views";

function Since({ p }: { p: Person }) {
  const by = (p.was || p.rank!) - p.rank!;
  const places = (n: number) => `${n} ${n === 1 ? "place" : "places"}`;
  return (
    <section>
      <h3>This week</h3>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <Move now={p.rank} was={p.was} />
        <span>
          {!p.was
            ? "No place last week to compare with."
            : by > 0
              ? `Up ${places(by)} on last week, from #${p.was} to #${p.rank}.`
              : by < 0
                ? `Down ${places(-by)} on last week, from #${p.was} to #${p.rank}.`
                : "Same place as last week."}
        </span>
        {!!p.gained && (
          <span className="font-mono font-bold text-up">
            +{number(p.gained)} points today
          </span>
        )}
        <Gains p={p} />
        <Progress race={p.race} />
      </div>
    </section>
  );
}
function Points({ p, ranked }: { p: Person; ranked: number }) {
  const [on, point] = useState("");
  const total = p.points || 1;
  let before = 0;
  const part = (
    key: string,
    label: string,
    n: number,
    counted: number,
    earned: number,
  ) => {
    const middle = ((before + earned / 2) / total) * 100;
    before += earned;
    return { key, label, n, counted, earned, middle };
  };
  const parts = RULES.map((r, i) => {
    const n = read(p, r.key) || 0;
    const counted = p.counted?.[i] ?? n;
    return part(r.key, r.label, n, counted, counted * r.each);
  });
  // The rest of the total is the bonus for work past the limits.
  const bonus = total - before;
  if (p.points && bonus > 0) {
    const extra = parts.reduce((sum, x) => sum + x.n - x.counted, 0);
    parts.push(part("bonus", "Bonus", extra, extra, bonus));
  }
  const shown = parts.find((x) => x.key === on);
  const count = (x: (typeof parts)[number]) =>
    x.key === "streak"
      ? "days in a row"
      : x.key === "bonus"
        ? `${number(x.n)} past the weekly limits`
        : (x.n > x.counted
            ? `${number(x.counted)} of ${number(x.n)}`
            : number(x.n)) +
          " " +
          (x.n === 1 ? x.label.slice(0, -1) : x.label).toLowerCase();
  return (
    <section onPointerLeave={() => point("")}>
      <div className="flex items-baseline justify-between gap-3">
        <h3>Where the points come from</h3>
        <span className="text-xs text-muted-foreground">
          Top {Math.max(1, Math.ceil((p.rank! / ranked) * 100))}%
          <span className="hidden sm:inline">
            {" "}
            of {number(ranked)} developers
          </span>
        </span>
      </div>
      <div className="relative mt-2">
        {shown && (
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-full z-10 mb-1.5 -translate-x-1/2 rounded-md bg-foreground px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-background"
            // Kept away from the ends so the label stays inside the popup.
            style={{ left: `clamp(6rem, ${shown.middle}%, 100% - 6rem)` }}
          >
            {count(shown)}
          </span>
        )}
        <div className="flex h-5 gap-0.5 overflow-hidden rounded-sm">
          {parts.map(
            (x) =>
              !!x.earned && (
                <span
                  key={x.key}
                  onPointerEnter={() => point(x.key)}
                  className={cn(
                    "min-w-1 transition-opacity",
                    on && on !== x.key && "opacity-35",
                  )}
                  style={{ flexGrow: x.earned, background: `var(--${x.key})` }}
                />
              ),
          )}
        </div>
      </div>
      <ul
        className={cn(
          "mt-2 grid grid-cols-2 gap-x-2",
          bonus > 0 ? "sm:grid-cols-3" : "sm:grid-cols-5",
        )}
      >
        {parts.map((x) => (
          <li key={x.key}>
            <button
              onPointerEnter={() => point(x.key)}
              onFocus={() => point(x.key)}
              onBlur={() => point("")}
              onClick={() => point(x.key)}
              className={cn(
                "w-full rounded-sm py-1 text-left transition-opacity",
                on && on !== x.key && "opacity-50",
              )}
            >
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: `var(--${x.key})` }}
                />
                {x.label}
              </span>
              <span className="font-mono text-sm font-bold">
                {number(x.earned)}
              </span>
              <span className="sr-only"> points from {count(x)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
// `who` is enough to open at once; `p` arrives when that list has loaded.
export function Profile({
  who,
  p,
  ranked,
  failed,
  onJoin,
  onForget,
}: {
  who: Entry;
  p?: Person;
  ranked: number;
  failed: boolean;
  // Set while nobody has joined from this browser.
  onJoin?: () => void;
  // Set on the visitor's own profile.
  onForget?: () => void;
}) {
  const activity = useActivity(who.login);
  const [day, point] = useState<{ count: number; date: Date } | null>(null);
  const loaded = activity && activity !== "failed" ? activity : null;
  const year = loaded && readCalendar(loaded.calendar);
  const streak = year && streaks(year.days.map((d) => d.count));
  const wait = activity === "failed" ? "Unavailable" : "…";
  const days = (n: number) => `${number(n)} ${n === 1 ? "day" : "days"}`;
  const count = (n?: number | null) =>
    !loaded ? wait : n == null ? "Pending" : number(n);
  const facts: [string, string][] = [
    ["Best streak", streak ? days(streak.best) : wait],
    ["Current streak", streak ? days(streak.current) : wait],
    ["Busiest day", year?.weekday ?? wait],
    ["Busiest month", year?.month ?? wait],
    ["All-time commits", count(loaded?.commits)],
    ["All-time pull requests", count(loaded?.prs)],
  ];
  const medal = !!p?.rank && p.rank < 4;
  const dormant = p?.dormant ?? who.dormant;
  return (
    <>
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-3 border-b bg-muted p-4 pr-13 sm:px-5 sm:pr-13",
          medal && `metal place-${p.rank}`,
        )}
      >
        <Avatar
          p={who}
          size={160}
          className={cn("size-14 sm:size-16", medal && "border-3 border-ink")}
        />
        <div className="min-w-0 flex-1 basis-40">
          <DialogTitle className="font-heading text-xl leading-tight font-extrabold wrap-break-word sm:text-2xl">
            {who.name || who.login}
            <Verified p={who} />
          </DialogTitle>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span className="truncate">@{who.login}</span>
            {dormant && <DormantTag />}
          </p>
          {!!who.languages?.length && (
            <p className="mt-1 flex flex-wrap gap-x-3">
              <span className="sr-only">Most used languages: </span>
              {who.languages.map((l) => (
                <Language key={l} name={l} />
              ))}
            </p>
          )}
        </div>
        {!!p?.rank && (
          <p className="font-mono leading-none font-extrabold tracking-tighter max-sm:flex max-sm:w-full max-sm:items-baseline max-sm:gap-2.5">
            <span className="text-3xl sm:text-4xl">#{p.rank}</span>
            <span className="block font-sans text-sm sm:mt-1 sm:text-xs font-semibold tracking-normal">
              {number(p.points || 0)} points
            </span>
          </p>
        )}
      </div>
      <div className="space-y-5 p-4 sm:p-5 [&_h3]:text-base">
        {loaded?.bio && (
          <p className="line-clamp-3 text-sm text-pretty">{loaded.bio}</p>
        )}
        <section>
          <Graph activity={activity} onDay={point} />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {activity === "failed" ? (
              "GitHub did not return this activity. Close this and try again in a minute."
            ) : day ? (
              <>
                <span className="font-mono font-bold text-foreground">
                  {number(day.count)}
                </span>{" "}
                {day.count === 1 ? "contribution" : "contributions"} on{" "}
                {day.date.toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </>
            ) : loaded ? (
              <>
                <span className="font-mono font-bold text-foreground">
                  {number(loaded.calendar.totalContributions)}
                </span>{" "}
                contributions in the past year
              </>
            ) : (
              "Loading activity"
            )}
          </p>
        </section>
        {p?.rank ? (
          <>
            <Since p={p} />
            <Points p={p} ranked={ranked} />
          </>
        ) : p ? (
          <p className="text-muted-foreground">
            {p.dormant
              ? "Not ranked, with no activity in the last 60 days."
              : "No points yet this week. The next commit, pull request or issue brings a place."}
          </p>
        ) : failed ? (
          <p className="text-muted-foreground">
            Points could not be loaded. Close this and try again.
          </p>
        ) : (
          <div role="status" aria-label="Loading points">
            <Skeleton className="h-36" />
          </div>
        )}
        {!!loaded?.repos?.length && (
          <section>
            <h3>Top starred projects</h3>
            <ul className="mt-1.5 space-y-1.5 text-sm">
              {loaded.repos.map((r) => (
                <li key={r.repo} className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 truncate">
                    <a
                      href={`https://github.com/${who.login}/${r.repo}`}
                      className="font-semibold hover:underline"
                    >
                      {r.repo}
                    </a>
                    {r.about && (
                      <span className="ml-2 text-muted-foreground">
                        {r.about}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-1 font-mono font-bold">
                    <Star aria-hidden className="size-3.5 text-(--stars)" />
                    {number(r.stars)}
                    <span className="sr-only">
                      {r.stars === 1 ? " star" : " stars"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd
                className={cn(
                  "text-sm font-bold",
                  /^\d/.test(value) && "font-mono",
                )}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <DialogDescription className="text-xs">
            {!loaded
              ? "Public GitHub profile"
              : loaded.source === "directory"
                ? "Public listing, submitted by the community"
                : loaded.source === "joined"
                  ? "Joined with GitHub"
                  : loaded.source === "search"
                    ? "Added from public GitHub data"
                    : "Imported from DevRank LK"}
          </DialogDescription>
          <div className="flex flex-wrap items-center gap-2">
            {!who.verified && (
              <>
                <Button asChild variant="ghost" size="sm">
                  <a href={OPT_OUT}>Opt out</a>
                </Button>
                {onJoin && (
                  <Button variant="outline" size="sm" onClick={onJoin}>
                    <BadgeCheck /> This is me
                  </Button>
                )}
              </>
            )}
            {onForget && (
              <Button variant="ghost" size="sm" onClick={onForget}>
                Not you? Forget on this browser
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <a href={"https://github.com/" + who.login}>
                View GitHub profile <ExternalLink />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
