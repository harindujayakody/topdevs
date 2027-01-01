"use client";
import { ExternalLink } from "lucide-react";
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
} from "./parts";
import { RULES, streaks } from "./points";

function Since({ p }: { p: Person }) {
  const by = (p.was || p.rank!) - p.rank!;
  const places = (n: number) => `${n} ${n === 1 ? "place" : "places"}`;
  return (
    <section>
      <h3 className="text-lg">This week</h3>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Move now={p.rank} was={p.was} />
        <span>
          {by > 0
            ? `Gained ${places(by)}, from #${p.was} to #${p.rank}.`
            : by < 0
              ? `Lost ${places(-by)}, from #${p.was} to #${p.rank}. Others earned more.`
              : "Same place."}
        </span>
        {!!p.gained && (
          <span className="font-mono font-bold text-up">
            +{number(p.gained)} ranking points
          </span>
        )}
        <Gains week={p.week} />
        <Progress race={p.race} />
      </div>
    </section>
  );
}
function Points({ p }: { p: Person }) {
  const parts = RULES.map((r) => {
    const n = read(p, r.key) || 0;
    return { ...r, n, earned: Math.min(n, r.max) * r.each };
  });
  return (
    <section>
      <h3 className="text-lg">Where the points come from</h3>
      <div
        aria-hidden
        className="mt-3 flex h-4 gap-0.5 overflow-hidden rounded-sm"
      >
        {parts.map(
          (x) =>
            !!x.earned && (
              <span
                key={x.key}
                style={{ flexGrow: x.earned, background: `var(--${x.key})` }}
              />
            ),
        )}
      </div>
      <table className="mt-3 w-full text-sm">
        <tbody>
          {parts.map((x) => (
            <tr key={x.key} className="border-b last:border-0">
              <th scope="row" className="py-2 text-left font-medium">
                <span
                  aria-hidden
                  className="mr-2 inline-block size-2.5 rounded-full"
                  style={{ background: `var(--${x.key})` }}
                />
                {x.label}
              </th>
              <td className="py-2 text-right text-muted-foreground">
                {x.n > x.max && (
                  <>
                    <span className="font-mono">{number(x.max)}</span> of{" "}
                  </>
                )}
                <span className="font-mono">{number(x.n)}</span>
              </td>
              <td className="w-24 py-2 text-right font-mono font-bold">
                {number(x.earned)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
// `who` is enough to open at once; `p` arrives when that list has loaded.
export function Profile({
  who,
  p,
  ranked,
  failed,
  onForget,
}: {
  who: Entry;
  p?: Person;
  ranked: number;
  failed: boolean;
  // Set on the visitor's own profile.
  onForget?: () => void;
}) {
  const activity = useActivity(who.login);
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
          "flex flex-wrap items-center gap-x-5 gap-y-4 border-b bg-muted p-5 pr-14 sm:p-7 sm:pr-14",
          medal && `metal place-${p.rank}`,
        )}
      >
        <Avatar
          p={who}
          className={cn("size-14 sm:size-24", medal && "border-3 border-ink")}
        />
        <div className="min-w-0 flex-1 basis-40">
          <DialogTitle className="font-heading text-xl leading-tight font-extrabold wrap-break-word sm:text-3xl">
            {who.name || who.login}
          </DialogTitle>
          <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
            <span className="truncate">@{who.login}</span>
            {dormant && <DormantTag />}
          </p>
          {!!who.languages?.length && (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <span className="sr-only">Most used languages: </span>
              {who.languages.map((l) => (
                <Language key={l} name={l} />
              ))}
            </p>
          )}
        </div>
        {!!p?.rank && (
          <p className="font-mono leading-none font-extrabold tracking-tighter">
            <span className="text-5xl sm:text-6xl">#{p.rank}</span>
            <span className="mt-2 block font-sans text-sm font-semibold tracking-normal">
              {number(p.points || 0)} points
            </span>
          </p>
        )}
      </div>
      <div className="space-y-7 p-5 sm:p-7">
        {loaded?.bio && <p className="text-pretty">{loaded.bio}</p>}
        <section>
          <Graph activity={activity} />
          <p className="mt-2 text-sm text-muted-foreground">
            {activity === "failed" ? (
              "GitHub did not return this activity. Close this and try again in a minute."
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
            <Points p={p} />
            <p className="text-sm text-muted-foreground">
              Top {Math.max(1, Math.ceil((p.rank / ranked) * 100))}% of{" "}
              {number(ranked)} ranked developers.
            </p>
          </>
        ) : p ? (
          <p className="text-muted-foreground">
            {p.dormant
              ? "Not ranked, with no activity in the last 90 days."
              : "Not ranked yet. Stats are on the way."}
          </p>
        ) : failed ? (
          <p className="text-muted-foreground">
            Points could not be loaded. Close this and try again.
          </p>
        ) : (
          <div role="status" aria-label="Loading points">
            <Skeleton className="h-56" />
          </div>
        )}
        <dl className="grid gap-x-8 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-4 border-b py-2.5"
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className={cn("font-bold", /^\d/.test(value) && "font-mono")}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <DialogDescription>
            {!loaded
              ? "Public GitHub profile"
              : loaded.source === "directory"
                ? "Public listing, submitted by the community"
                : loaded.source === "joined"
                  ? "Joined with GitHub"
                  : "Imported from DevRank LK"}
          </DialogDescription>
          <div className="flex flex-wrap gap-2">
            {onForget && (
              <Button variant="ghost" onClick={onForget}>
                Not you? Forget on this browser
              </Button>
            )}
            <Button asChild variant="outline">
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
