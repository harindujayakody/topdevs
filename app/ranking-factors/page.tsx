import { ListOrdered } from "lucide-react";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Brand, Footer, StarLink } from "../frame";
import { number, RULES } from "../points";
import { Factors } from "../rules";
import Theme from "../theme";

const title =
  "Ranking Factors: How Sri Lankan Top Developers Are Scored | TopDevs";
const description =
  "How TopDevs scores Sri Lankan top developers: points for commits, pull requests, issues, code reviews and daily streaks, and how the ranking differs from the weekly race.";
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
  issues: "Issues you open in public repositories.",
  reviews: "Reviews you submit on pull requests in public repositories.",
  streak:
    "Days in a row with a contribution on your public GitHub calendar. The first day earns 5, the next 10, up to 35 on day seven, so a full week is worth 140. Miss a day and you start again from 5, as everyone does each Monday. Counts from Monday 4 January 2027.",
};
const differences = [
  [
    "Counts from",
    "31 December 2026",
    "Monday, 12:00 AM. The first race began on 31 December 2026",
  ],
  ["Starts again", "Never", "Every Monday"],
  ["Your points", "Every week added together", "This week only"],
  [
    "Arrows compare with",
    "Your place when the week began",
    "Your place in last week’s race",
  ],
  ["Who is listed", "Everyone active", "The top 100"],
  [
    "When the week ends",
    "The total carries on",
    "The top 10 go to Past winners",
  ],
];
// An invented person's first three weeks, in the order of RULES.
const example = [
  [90, 8, 5, 10, 75],
  [40, 4, 0, 6, 30],
  [240, 12, 4, 6, 140],
];
const scores = example.map((week) =>
  RULES.reduce(
    (sum, r, i) => sum + Math.min(week[i], r.max ?? Infinity) * r.each,
    0,
  ),
);
const totals = scores.map((_, i) =>
  scores.slice(0, i + 1).reduce((a, b) => a + b),
);
const share = (n: number) => `${(n / totals[totals.length - 1]) * 100}%`;
const last = example[example.length - 1];

function Bar({ before = 0, score }: { before?: number; score: number }) {
  return (
    <span aria-hidden className="flex h-7 gap-0.5">
      {!!before && (
        <span
          className="rounded-sm bg-(--heat-1)"
          style={{ width: share(before) }}
        />
      )}
      <span
        className="rounded-sm bg-(--heat-3)"
        style={{ width: share(score) }}
      />
    </span>
  );
}

export default function RankingFactors() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background">
        <nav className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
          <Brand />
          <StarLink />
          <Theme />
          <Button asChild variant="outline" className="font-semibold">
            <a href="/">
              <ListOrdered />
              <span>
                <span className="max-sm:sr-only">See the </span>ranking
              </span>
            </a>
          </Button>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 [&_h2]:text-3xl [&_h2]:text-balance">
        <section className="pt-10 pb-12 lg:pt-16">
          <h1 className="text-4xl leading-[1.05] font-extrabold sm:text-6xl">
            Ranking factors
          </h1>
          <p className="mt-5 max-w-prose text-lg text-muted-foreground">
            The Ranking and This week score the same work with the same points.
            The difference is time: This week starts from zero every Monday, and
            the Ranking adds every week together.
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
            </dl>
          </div>
          <div className="lg:pt-17">
            <Factors />
            <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
              The limits apply per person, each week, in both lists. They stop
              automated work from deciding who leads.
            </p>
          </div>
        </section>

        <section className="border-t py-12">
          <h2>Ranking and This week, side by side</h2>
          <div className="mt-6 overflow-hidden rounded-md border bg-card">
            <table className="w-full table-fixed text-left text-sm sm:text-base">
              <thead className="border-b bg-muted">
                <tr>
                  <td className="w-[28%] sm:w-1/4" />
                  <th scope="col" className="p-3 font-semibold sm:px-6">
                    Ranking
                  </th>
                  <th scope="col" className="p-3 font-semibold sm:px-6">
                    This week
                  </th>
                </tr>
              </thead>
              <tbody>
                {differences.map(([name, ranking, week]) => (
                  <tr key={name} className="border-b align-top last:border-0">
                    <th
                      scope="row"
                      className="py-3.5 pl-3 font-normal text-muted-foreground sm:pl-6"
                    >
                      {name}
                    </th>
                    <td className="p-3.5 px-3 sm:px-6">{ranking}</td>
                    <td className="p-3.5 px-3 sm:px-6">{week}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border-t py-12">
          <h2>The same three weeks in both lists</h2>
          <p className="mt-3 max-w-prose text-muted-foreground">
            An example developer makes {last[0]} commits, {last[1]} pull
            requests, {last[2]} issues and {last[3]} reviews in week 3, and is
            active all seven days. The first {RULES[0].max} commits count, so
            the week is worth{" "}
            <span className="font-mono whitespace-nowrap text-foreground">
              {RULES.map(
                (r, i) => Math.min(last[i], r.max ?? Infinity) * r.each,
              ).join(" + ")}{" "}
              = {number(scores[2])}
            </span>
            .
          </p>
          <div className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-2">
            {(["This week", "Ranking"] as const).map((list) => (
              <div key={list}>
                <h3 className="text-xl">{list}</h3>
                <ol className="mt-4 space-y-3">
                  {scores.map((score, i) => {
                    const before = list === "Ranking" ? totals[i] - score : 0;
                    return (
                      <li
                        key={i}
                        className="grid grid-cols-[4rem_1fr_4rem] items-center gap-3"
                      >
                        <span className="text-sm text-muted-foreground">
                          Week {i + 1}
                        </span>
                        <Bar before={before} score={score} />
                        <span className="text-right font-mono text-lg font-extrabold">
                          {number(before + score)}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="size-3 rounded-sm bg-(--heat-3)" />
              Earned that week
            </span>
            <span className="flex items-center gap-2">
              <span className="size-3 rounded-sm bg-(--heat-1)" />
              Carried over from earlier weeks
            </span>
          </p>
        </section>

        <section className="grid gap-x-16 gap-y-10 border-t pt-12 leading-relaxed text-muted-foreground lg:grid-cols-2 [&_h2]:mb-3 [&_h2]:text-foreground">
          <div className="max-w-prose">
            <h2>What earns nothing</h2>
            <p>
              Stars, followers, past-year streaks and lifetime totals have their
              own lists, but they don’t change your rank. Private work is never
              read. After 90 days without public activity, a profile moves to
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
    </>
  );
}
