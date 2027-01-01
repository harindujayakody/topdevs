"use client";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, Gains, Laurel } from "./parts";
import { number, weekLabel, type Weeks } from "./data";

type Week = Weeks["past"][number];
export function PastWinners({
  past,
  onOpen,
}: {
  past: Week[];
  onOpen: (login: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-12 lg:grid-cols-2">
      {past.map(({ week, people }) => (
        <section key={week} aria-labelledby={"w" + week}>
          <h2 id={"w" + week} className="mb-3 text-2xl">
            {weekLabel(week)}
          </h2>
          <ol className="overflow-hidden rounded-lg border bg-card">
            {people.map((p, i) => (
              <li
                key={p.login}
                className={cn(
                  "relative flex items-center gap-3 border-b px-4 transition-colors last:border-0 sm:gap-4 sm:px-5",
                  i === 0 ? "py-5" : i < 3 ? "py-3" : "py-2.5 hover:bg-muted",
                  i < 3 && `metal place-${i + 1} border-0`,
                )}
              >
                <span
                  className={cn(
                    "shrink-0 font-mono leading-none font-extrabold tracking-tighter",
                    i === 0
                      ? "w-10 text-6xl"
                      : i < 3
                        ? "w-10 text-4xl"
                        : "w-10 text-lg text-muted-foreground",
                  )}
                >
                  {i + 1}
                </span>
                <Avatar
                  p={p}
                  className={cn(
                    i === 0
                      ? "size-12 sm:size-16"
                      : i < 3
                        ? "size-11"
                        : "size-9",
                    i < 3 && "border-2 border-ink",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <button
                    onClick={() => onOpen(p.login)}
                    className={cn(
                      "block max-w-full text-left after:absolute after:inset-0",
                      i === 0
                        ? "line-clamp-2 font-heading text-base leading-tight wrap-break-word font-extrabold sm:text-2xl"
                        : i < 3
                          ? "truncate font-heading font-bold"
                          : "truncate font-semibold",
                    )}
                  >
                    {p.name || p.login}
                  </button>
                  <span className="hidden text-sm sm:block">
                    <Gains
                      week={[
                        p.commits,
                        p.prs,
                        p.issues,
                        p.reviews,
                        p.streak || 0,
                      ]}
                    />
                  </span>
                </span>
                <span
                  className={cn(
                    "font-mono font-extrabold",
                    i === 0 ? "text-2xl sm:text-4xl" : "text-lg",
                  )}
                >
                  {number(p.points)}
                  <span className="sr-only"> points</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

const tilt = [
  "z-20 col-span-2 w-52 justify-self-center sm:order-2 sm:w-70",
  "z-10 -rotate-2 sm:order-1 sm:-mr-2 sm:mt-14 sm:w-54 sm:-rotate-6",
  "z-10 rotate-2 sm:order-3 sm:-ml-2 sm:mt-20 sm:w-54 sm:rotate-6",
];
export function WinnersDialog({
  latest,
  open,
  onClose,
}: {
  latest: Week;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center-safe gap-0 overflow-x-hidden overflow-y-auto rounded-none border-0 px-5 py-6 sm:max-w-none"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {Array.from({ length: 48 }, (_, i) => (
            <span
              key={i}
              className="confetti"
              style={
                {
                  left: ((i * 37) % 100) + "%",
                  background: `var(--heat-${1 + (i % 4)})`,
                  animationDelay: ((i * 53) % 24) / 10 + "s",
                  "--drift": ((i * 29) % 90) - 45 + "px",
                  "--spin": 300 + ((i * 71) % 500) + "deg",
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <ol className="relative grid w-full max-w-sm grid-cols-2 gap-3 sm:flex sm:max-w-none sm:items-start sm:justify-center sm:gap-0">
          {latest.people.slice(0, 3).map((p, i) => (
            <li
              key={p.login}
              className={cn(
                "deal min-w-0 sm:shrink-0",
                tilt[i],
                `place-${i + 1}`,
              )}
              style={{ animationDelay: i * 90 + "ms" }}
            >
              <div className="metal flex flex-col items-center rounded-lg border-3 border-background px-3 py-4 text-center sm:px-6 sm:py-7">
                <div className="flex items-center gap-1">
                  <Laurel className={i ? "h-11 sm:h-14" : "h-14 sm:h-20"} />
                  <span
                    className={cn(
                      "font-mono font-extrabold",
                      i ? "text-4xl sm:text-5xl" : "text-5xl sm:text-7xl",
                    )}
                  >
                    <span className="sr-only">Place </span>
                    {i + 1}
                  </span>
                  <Laurel
                    className={cn(
                      "-scale-x-100",
                      i ? "h-11 sm:h-14" : "h-14 sm:h-20",
                    )}
                  />
                </div>
                <Avatar
                  p={p}
                  size={224}
                  className={cn(
                    "mt-2 border-3 border-ink sm:mt-4",
                    i ? "size-12 sm:size-18" : "size-16 sm:size-28",
                  )}
                />
                <strong
                  className={cn(
                    "mt-3 line-clamp-2 w-full font-heading leading-tight font-extrabold wrap-break-word",
                    i ? "text-sm sm:text-lg" : "text-lg sm:text-xl",
                  )}
                >
                  {p.name || p.login}
                </strong>
                <span className="w-full truncate text-sm text-muted-foreground">
                  @{p.login}
                </span>
                <span className="mt-2 font-mono font-extrabold sm:text-lg">
                  {number(p.points)} points
                </span>
                <span className="mt-1 text-xs font-medium whitespace-nowrap text-muted-foreground">
                  {weekLabel(latest.week)}
                </span>
              </div>
            </li>
          ))}
        </ol>
        <DialogTitle className="relative mt-6 text-center font-heading text-3xl font-extrabold sm:mt-10 sm:text-5xl">
          Last week’s winners
        </DialogTitle>
        <DialogDescription className="relative mt-3 max-w-md text-center text-base">
          They earned the most points from commits, pull requests, issues, code
          reviews and daily streaks. This week’s race is already open.
        </DialogDescription>
        <Button
          size="lg"
          className="relative mt-6 w-full max-w-md text-base hover:bg-(--primary-hover)"
          onClick={onClose}
        >
          Continue
        </Button>
      </DialogContent>
    </Dialog>
  );
}
