import {
  ArrowUpDown,
  CalendarDays,
  Flame,
  Moon,
  type LucideIcon,
} from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { number } from "./data";
import { RULES } from "./points";

const most = Math.max(...RULES.map((r) => r.each * r.max));
const notes: [LucideIcon, string, string][] = [
  [
    CalendarDays,
    "This week",
    "Weeks start on Monday at 12:00 AM and end on Sunday at 11:59 PM, Sri Lanka time. Everyone starts from zero. Only that week’s commits, pull requests and issues count, up to 200 commits and 50 pull requests.",
  ],
  [
    ArrowUpDown,
    "Places gained and lost",
    "Arrows compare your place now with your place without this week’s work. They start again every Monday.",
  ],
  [
    Flame,
    "Streaks",
    "Days in a row with at least one contribution, over the past year. Today can’t break a streak until it’s over. Ties go to the person with more all-time commits.",
  ],
  [
    Moon,
    "Dormant",
    "No activity in 90 days means no points and no rank. We check for new activity weekly, or you can join with GitHub to return right away.",
  ],
];

export function Rules() {
  return (
    <>
      <div className="p-6 sm:p-8">
        <DialogTitle className="font-heading text-3xl font-extrabold sm:text-4xl">
          How it works
        </DialogTitle>
        <DialogDescription className="mt-2 max-w-prose text-base">
          Points cover your public GitHub activity from the past year. Each
          activity has a limit, so automated commits or one viral repository
          can’t decide the ranking.
        </DialogDescription>
        <ul className="mt-7 space-y-4">
          {RULES.map((r) => (
            <li
              key={r.key}
              className="grid grid-cols-[3.5rem_1fr] items-center gap-x-4"
            >
              <span
                className="font-mono text-4xl font-extrabold tracking-tighter"
                style={{ color: `var(--${r.key})` }}
              >
                +{r.each}
              </span>
              <div>
                <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-semibold">{r.label}</span>
                  <span className="text-sm text-muted-foreground">
                    first <span className="font-mono">{number(r.max)}</span>{" "}
                    count, max{" "}
                    <span className="font-mono font-bold text-foreground">
                      {number(r.each * r.max)}
                    </span>
                  </span>
                </p>
                <span
                  aria-hidden
                  className="mt-2 block h-2.5 overflow-hidden rounded-sm bg-(--heat-0)"
                >
                  <span
                    className="block h-full rounded-sm"
                    style={{
                      width: `${((r.each * r.max) / most) * 100}%`,
                      background: `var(--${r.key})`,
                    }}
                  />
                </span>
              </div>
            </li>
          ))}
        </ul>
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
        Stars come from your top 100 public repositories, without forks. Most
        profiles were submitted by the community, so a listing doesn’t mean
        someone is a member or has a verified location. For corrections or
        removal,{" "}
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
