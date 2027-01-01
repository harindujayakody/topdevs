"use client";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, DormantTag, Move } from "./parts";
import { api, number, readCalendar, type Calendar, type Ranked } from "./data";

const shade = ["bg-muted", "bg-heat/35", "bg-heat/55", "bg-heat/80", "bg-heat"];
const level = (n: number) =>
  n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
export function Profile({ p, ranked }: { p: Ranked; ranked: number }) {
  const [calendar, set] = useState<Calendar | null | "failed">(null);
  useEffect(() => {
    let current = true;
    set(null);
    fetch(api + "/api/calendar/" + p.login)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(
        (c) => current && set(c as Calendar),
        () => current && set("failed"),
      );
    return () => {
      current = false;
    };
  }, [p.login]);
  const year =
    calendar && calendar !== "failed" ? readCalendar(calendar) : null;
  const wait = calendar === "failed" ? "Unavailable" : "…";
  const show = (n?: number | null) => (n == null ? "Pending" : number(n));
  const facts: [string, string][] = [
    ["Longest streak", year ? `${number(year.streak)} days` : wait],
    ["Busiest day", year?.weekday ?? wait],
    ["Busiest month", year?.month ?? wait],
    ["Commits this year", show(p.commits_this_year)],
    ["Pull requests this year", show(p.prs_this_year)],
    ["Issues this year", show(p.issues_this_year)],
    ["All-time commits", show(p.total_commits)],
    ["All-time pull requests", show(p.total_prs)],
    ["Stars earned", show(p.total_stars)],
    ["Followers", show(p.followers)],
  ];
  return (
    <>
      <div
        className={cn(
          "flex items-center gap-4 pr-8",
          p.rank > 0 && p.rank < 4 && `place-${p.rank}`,
        )}
      >
        <Avatar
          p={p}
          className={cn(
            "size-16",
            p.rank > 0 &&
              p.rank < 4 &&
              "ring-2 ring-(--metal) ring-offset-2 ring-offset-background",
          )}
        />
        <div className="min-w-0">
          <DialogTitle className="truncate font-heading text-xl leading-tight">
            {p.name || p.login}
          </DialogTitle>
          <p className="truncate text-muted-foreground">@{p.login}</p>
        </div>
        {p.dormant && <DormantTag />}
      </div>
      {p.bio && <p className="text-sm text-pretty">{p.bio}</p>}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {p.rank ? (
          <>
            <span className="font-mono text-4xl font-semibold">#{p.rank}</span>
            <Move now={p.rank} was={p.was} />
            <span className="text-muted-foreground">
              Top {Math.max(1, Math.ceil((p.rank / ranked) * 100))}% of{" "}
              {number(ranked)} ranked developers
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">
            {p.dormant
              ? "Not ranked. No activity in the last 90 days."
              : "Not ranked yet. Stats are on the way."}
          </span>
        )}
      </div>
      <div>
        {year ? (
          <div
            role="img"
            aria-label={`${number((calendar as Calendar).totalContributions)} contributions in the past year`}
            className="grid grid-flow-col grid-rows-7 gap-px sm:gap-0.5"
          >
            {year.days.map((d, i) => (
              <span
                key={d.date.getTime()}
                // A first week that starts midweek still lines up by weekday.
                style={i ? undefined : { gridRowStart: d.date.getUTCDay() + 1 }}
                className={cn(
                  "aspect-square rounded-[1px] sm:rounded-xs",
                  shade[level(d.count)],
                )}
              />
            ))}
          </div>
        ) : calendar === "failed" ? (
          <p className="text-sm text-muted-foreground">
            GitHub did not return the activity calendar. Close this and try
            again in a minute.
          </p>
        ) : (
          <Skeleton className="aspect-[53/7] w-full" />
        )}
        {year && (
          <p className="mt-2 text-sm text-muted-foreground">
            <span className="font-mono text-foreground">
              {number((calendar as Calendar).totalContributions)}
            </span>{" "}
            contributions in the past year
          </p>
        )}
      </div>
      <dl className="grid gap-x-8 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 border-b py-2.5 text-sm"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("font-medium", /^\d/.test(value) && "font-mono")}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {!!p.top_languages?.length && (
        <p className="text-sm">
          <span className="text-muted-foreground">Mostly writes </span>
          {p.top_languages.join(", ")}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DialogDescription>
          {p.source === "directory"
            ? "Public directory listing, submitted by the community"
            : p.source === "joined"
              ? "Joined with GitHub"
              : "Imported from DevRank LK"}
        </DialogDescription>
        <Button asChild variant="outline">
          <a href={"https://github.com/" + p.login}>
            View GitHub profile <ExternalLink />
          </a>
        </Button>
      </div>
    </>
  );
}
