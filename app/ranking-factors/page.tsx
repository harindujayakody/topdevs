import { ListOrdered } from "lucide-react";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { BottomBar, Drawer } from "../drawer";
import { Brand, Footer, StarLink } from "../frame";
import { BONUS, number, RULES, RULES_WEEK, score, type Work } from "../points";
import { Factors } from "../rules";
import Theme from "../theme";

const title =
  "Ranking Factors: How Sri Lankan Top Developers Are Scored | TopDevs";
const description =
  "How TopDevs scores Sri Lankan top developers: points for commits, pull requests, issues, code reviews and daily streaks, the weekly limits, and how each week starts and ends.";
const images = ["/opengraph-image.png"];
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/ranking-factors" },
  openGraph: {
    title,
    description,
    url: "/ranking-factors",
    siteName: "TopDevs",
    type: "article",
    locale: "en_LK",
    images,
  },
};

const counted: Record<(typeof RULES)[number]["key"], string> = {
  commits:
    "Commits to the main branch of a public repository. Commits in forks don’t count.",
  prs: "Pull requests you open in public repositories, merged or not.",
  issues:
    "Issues you open in public repositories. The limit of 50 a week starts on Monday 4 January 2027.",
  reviews: "Reviews you submit on pull requests in public repositories.",
  streak:
    "Days in a row with a contribution on your public GitHub calendar. The first day earns 5, the next 10, up to 35 on day seven, so a full week is worth 140. Miss a day and you start again from 5, as everyone does each Monday. Counts from Monday 4 January 2027.",
};
const week = [
  [
    "It starts",
    "Monday at 12:00 AM, Sri Lanka time, from zero for everyone. The first week began late, on 31 December 2026.",
  ],
  ["It ends", "Sunday at 11:59 PM. The top 10 go to Past winners."],
  [
    "Arrows",
    "Your place now against your final place last week. There are none until you have both.",
  ],
  ["Points today", "What you have earned since midnight, shown in green."],
  ["Who is listed", "Everyone with public activity in the last 60 days."],
];
// An invented person's week, in the order of RULES.
const example = [240, 12, 4, 6, 140];
const { points: total, bonus } = score(
  RULES_WEEK,
  Object.fromEntries(RULES.map((r, i) => [r.key, example[i]])) as Work,
);
const earned = [
  ...RULES.map((r, i) => ({
    key: r.key,
    label: r.label,
    points: Math.min(example[i], r.max ?? Infinity) * r.each,
  })),
  { key: "bonus", label: "Bonus", points: bonus },
];

export default function RankingFactors() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background">
        <nav className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 max-md:pr-2 sm:px-6">
          <Brand />
          <StarLink />
          <span className="max-md:hidden">
            <Theme />
          </span>
          <Button asChild variant="outline" className="font-semibold">
            <a href="/">
              <ListOrdered />
              <span>
                <span className="max-sm:sr-only">See the </span>ranking
              </span>
            </a>
          </Button>
          <Drawer />
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 [&_h2]:text-3xl [&_h2]:text-balance">
        <section className="pt-8 pb-10 lg:pt-14">
          <h1 className="text-3xl leading-[1.05] font-extrabold sm:text-5xl">
            Ranking factors
          </h1>
          <p className="mt-5 max-w-prose text-lg text-muted-foreground">
            Points come from your public GitHub work since Monday. The most
            points lead, and next Monday everyone starts from zero again.
          </p>
        </section>

        <section className="grid gap-x-16 gap-y-8 border-t py-12 lg:grid-cols-2">
          <div>
            <h2>What earns points</h2>
            <dl className="mt-6 max-w-prose space-y-4">
              {RULES.map((r) => (
                <div key={r.key}>
                  <dt className="font-semibold">{r.label}</dt>
                  <dd className="text-muted-foreground">{counted[r.key]}</dd>
                </div>
              ))}
              <div>
                <dt className="font-semibold">Bonus</dt>
                <dd className="text-muted-foreground">
                  Commits, pull requests, issues and reviews past their limits
                  are added together. Every {BONUS.every} earn 1 point, up to{" "}
                  {BONUS.max} points a week. Counts from Monday 4 January 2027.
                </dd>
              </div>
            </dl>
          </div>
          <div className="lg:pt-17">
            <Factors />
            <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
              The limits apply per person, each week. They stop automated work
              from deciding who leads.
            </p>
          </div>
        </section>

        <section className="grid gap-x-16 gap-y-10 border-t py-12 lg:grid-cols-2">
          <div>
            <h2>How a week works</h2>
            <dl className="mt-6 max-w-prose space-y-4">
              {week.map(([name, text]) => (
                <div key={name}>
                  <dt className="font-semibold">{name}</dt>
                  <dd className="text-muted-foreground">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h2>An example week</h2>
            <p className="mt-6 max-w-prose text-muted-foreground">
              A developer makes {example[0]} commits, opens {example[1]} pull
              requests and {example[2]} issues, submits {example[3]} reviews and
              is active all seven days. The first {RULES[0].max} commits earn
              full points, and the other {example[0] - RULES[0].max} add a bonus
              of {bonus}.
            </p>
            <div aria-hidden className="mt-6 flex h-8 gap-0.5">
              {earned.map((r) => (
                <span
                  key={r.key}
                  className="min-w-1 rounded-sm"
                  style={{ flexGrow: r.points, background: `var(--${r.key})` }}
                />
              ))}
            </div>
            <dl className="mt-4 divide-y">
              {earned.map((r) => (
                <div key={r.key} className="flex items-center gap-3 py-2">
                  <dt className="flex flex-1 items-center gap-2.5">
                    <span
                      aria-hidden
                      className="size-3 rounded-full"
                      style={{ background: `var(--${r.key})` }}
                    />
                    {r.label}
                  </dt>
                  <dd className="font-mono font-bold">{number(r.points)}</dd>
                </div>
              ))}
              <div className="flex justify-between py-3 text-lg">
                <dt className="font-semibold">Points that week</dt>
                <dd className="font-mono font-extrabold">{number(total)}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="grid gap-x-16 gap-y-10 border-t pt-12 leading-relaxed text-muted-foreground lg:grid-cols-2 [&_h2]:mb-3 [&_h2]:text-foreground">
          <div className="max-w-prose">
            <h2>What earns nothing</h2>
            <p>
              Stars, followers, past-year streaks and lifetime totals have their
              own lists, but they don’t change your rank. Private work is never
              read. After 60 days without public activity, a profile moves to
              Dormant and loses its rank until it is active again.
            </p>
          </div>
          <div className="max-w-prose">
            <h2>Ties and timing</h2>
            <p>
              With equal points, more pull requests wins, then more commits.
              Everyone is recounted in turn, which takes up to two hours, so new
              work can take that long to show. A finished week closes after 5:30
              AM on Monday, Sri Lanka time, because GitHub may date work by UTC.
            </p>
          </div>
        </section>
      </main>
      <Footer />
      <BottomBar />
    </>
  );
}
