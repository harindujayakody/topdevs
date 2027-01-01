"use client";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, Laurel } from "./parts";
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
    <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
      {past.map(({ week, people }) => (
        <section key={week} aria-labelledby={"w" + week}>
          <h3 id={"w" + week} className="border-b pb-3 text-base">
            {weekLabel(week)}
          </h3>
          <ol>
            {people.map((p, i) => (
              <li
                key={p.login}
                className={cn(
                  "relative -mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted",
                  i < 3 && `place-${i + 1}`,
                )}
              >
                <span
                  className={cn(
                    "w-6 text-right font-mono text-sm font-semibold",
                    i < 3 ? "text-(--metal)" : "text-muted-foreground",
                  )}
                >
                  {i + 1}
                </span>
                <Avatar
                  p={p}
                  className={cn(
                    "size-8",
                    i < 3 &&
                      "ring-2 ring-(--metal) ring-offset-2 ring-offset-background",
                  )}
                />
                <button
                  onClick={() => onOpen(p.login)}
                  className="min-w-0 flex-1 truncate text-left text-sm font-medium after:absolute after:inset-0"
                >
                  {p.name || p.login}
                </button>
                <span className="font-mono text-sm">{number(p.points)}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

const tilt = [
  "z-20 col-span-2 w-48 justify-self-center sm:order-2 sm:w-56",
  "z-10 -rotate-2 sm:order-1 sm:-mr-5 sm:mt-12 sm:w-48 sm:-rotate-8",
  "z-10 rotate-2 sm:order-3 sm:-ml-5 sm:mt-16 sm:w-48 sm:rotate-8",
];
const paper = ["var(--gold)", "var(--silver)", "var(--bronze)", "var(--up)"];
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
        className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center-safe gap-0 overflow-x-hidden overflow-y-auto rounded-none border-0 px-5 py-8 sm:max-w-none"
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
                  background: paper[i % 4],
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
              <div className="medal flex flex-col items-center rounded-2xl border px-4 py-4 text-center sm:px-6 sm:py-6 shadow-(--shade)">
                <div className="flex items-center gap-1 text-(--metal)">
                  <Laurel className="h-11 sm:h-16" />
                  <span className="font-mono text-3xl font-bold sm:text-5xl">
                    <span className="sr-only">Place </span>
                    {i + 1}
                  </span>
                  <Laurel className="h-11 -scale-x-100 sm:h-16" />
                </div>
                <Avatar
                  p={p}
                  className={cn(
                    "mt-4 ring-2 ring-(--metal) ring-offset-2 ring-offset-card",
                    i === 0 ? "size-16 sm:size-20" : "size-12 sm:size-14",
                  )}
                />
                <strong className="mt-4 w-full truncate font-heading text-sm font-semibold sm:text-base">
                  {p.name || p.login}
                </strong>
                <span className="w-full truncate text-xs text-muted-foreground sm:text-sm">
                  @{p.login}
                </span>
                <span className="mt-3 font-mono text-xs font-medium sm:text-sm">
                  {number(p.points)} points
                </span>
                <span className="mt-1 text-xs whitespace-nowrap text-muted-foreground">
                  {weekLabel(latest.week)}
                </span>
              </div>
            </li>
          ))}
        </ol>
        <DialogTitle className="relative mt-8 text-center sm:mt-10 font-heading text-2xl sm:text-3xl">
          Last week’s winners
        </DialogTitle>
        <DialogDescription className="relative mt-3 max-w-sm text-center text-base">
          They earned the most points from commits, pull requests and issues.
          This week’s race is already open.
        </DialogDescription>
        <Button
          size="lg"
          className="relative mt-6 w-full sm:mt-8 max-w-sm"
          onClick={onClose}
        >
          Continue
        </Button>
      </DialogContent>
    </Dialog>
  );
}
