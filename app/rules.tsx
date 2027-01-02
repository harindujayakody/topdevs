import {
  ArrowUpDown,
  CalendarDays,
  Flame,
  Moon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BONUS, number, RULES, STREAK_STEP } from "./points";
import { OPT_OUT } from "./views";

const most = Math.max(...RULES.map((r) => r.each));
const notes: [LucideIcon, string, string][] = [
  [
    CalendarDays,
    "This week",
    "Weeks start on Monday at 12:00 AM and end on Sunday at 11:59 PM, Sri Lanka time. Everyone starts from zero each time, and the top 10 move to Past winners.",
  ],
  [
    ArrowUpDown,
    "Places gained and lost",
    "Arrows compare your place now with your final place last week. Green points are what you earned today.",
  ],
  [
    Flame,
    "Streaks",
    "Days in a row with at least one contribution, over the past year. Today can’t break a streak until it’s over. From 4 January 2027, days in a row within a week also earn points.",
  ],
  [
    Moon,
    "Dormant",
    "No activity in 60 days means no points and no rank. We check for new activity weekly, or you can join with GitHub to return right away.",
  ],
];

export function Factors({ className }: { className?: string }) {
  return (
    <ul className={cn("space-y-4", className)}>
      {RULES.map((r) => (
        <li
          key={r.key}
          className="grid grid-cols-[3.5rem_1fr] items-center gap-x-4"
        >
          <span
            className="font-mono text-4xl font-extrabold tracking-tighter"
            style={{ color: `var(--${r.key})` }}
          >
            +{r.key === "streak" ? STREAK_STEP : r.each}
          </span>
          <div>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-semibold">{r.label}</span>
              <span className="text-sm text-muted-foreground">
                {r.max ? (
                  <>
                    for the first{" "}
                    <span className="font-mono">{number(r.max)}</span> a week
                  </>
                ) : r.key === "streak" ? (
                  "more each day in a row"
                ) : (
                  "all count"
                )}
              </span>
            </p>
            {r.key === "streak" ? (
              <span className="mt-2 grid grid-cols-7 gap-0.5 text-center font-mono text-xs font-bold">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                  <span
                    key={day}
                    className="rounded-sm py-1"
                    style={{
                      background: `color-mix(in srgb, var(--streak) ${day * 7}%, var(--heat-0))`,
                    }}
                  >
                    <span className="sr-only">Day {day}: </span>
                    {day * STREAK_STEP}
                  </span>
                ))}
              </span>
            ) : (
              <span
                aria-hidden
                className="mt-2 block h-2.5 overflow-hidden rounded-sm bg-(--heat-0)"
              >
                <span
                  className="block h-full rounded-sm"
                  style={{
                    width: `${(r.each / most) * 100}%`,
                    background: `var(--${r.key})`,
                  }}
                />
              </span>
            )}
          </div>
        </li>
      ))}
      <li className="grid grid-cols-[3.5rem_1fr] items-center gap-x-4">
        <span className="font-mono text-4xl font-extrabold tracking-tighter text-(--bonus)">
          +1
        </span>
        <p className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="font-semibold">Bonus</span>
          <span className="text-sm text-muted-foreground">
            for every <span className="font-mono">{BONUS.every}</span> past a
            limit, up to <span className="font-mono">{BONUS.max}</span> points
          </span>
        </p>
      </li>
    </ul>
  );
}
export function Rules() {
  return (
    <>
      <div className="p-6 sm:p-8">
        <DialogTitle className="font-heading text-3xl font-extrabold sm:text-4xl">
          How it works
        </DialogTitle>
        <DialogDescription className="mt-2 max-w-prose text-base">
          Everyone starts from zero each Monday. Your week’s commits, pull
          requests, issues, code reviews and daily streaks earn points, and the
          most points lead. Weekly limits stop automated work from deciding the
          ranking, and work past them earns a small bonus. The issue limit and
          the bonus start on 4 January 2027.{" "}
          <a
            className="text-foreground underline underline-offset-4"
            href="/ranking-factors"
          >
            See every ranking factor
          </a>
          .
        </DialogDescription>
        <Factors className="mt-7" />
      </div>
      <div className="grid gap-x-10 gap-y-7 border-t bg-muted p-6 sm:grid-cols-2 sm:p-8">
        {notes.map(([Icon, title, text]) => (
          <section key={title}>
            <h3 className="flex items-center gap-2 text-lg">
              <Icon className="size-5 text-muted-foreground" aria-hidden />
              {title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {text}
            </p>
          </section>
        ))}
      </div>
      <p className="border-t p-6 text-sm leading-relaxed text-muted-foreground sm:px-8">
        Stars and followers don’t earn points, but have their own All-time
        lists. Most people were added from public GitHub data, so a listing
        doesn’t mean someone is a member. A tick means they joined with GitHub,
        not that their location is verified.{" "}
        <a
          className="text-foreground underline underline-offset-4"
          href={OPT_OUT}
        >
          Opt out
        </a>{" "}
        at any time, or for corrections{" "}
        <a
          className="text-foreground underline underline-offset-4"
          href="https://github.com/harindujayakody/topdevs/issues/new"
        >
          open an issue
        </a>
        . Points measure public activity, not skill.
      </p>
    </>
  );
}
