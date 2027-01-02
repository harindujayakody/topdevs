import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONTRIBUTE, OPT_OUT, REPO, views } from "./views";

// The parts every page shares.
export function Brand() {
  return (
    <a
      href="/"
      className="mr-auto flex items-center gap-2.5 font-heading text-xl font-extrabold tracking-tight"
    >
      <img
        src="/mark-dark.svg"
        width="32"
        height="32"
        alt=""
        className="hidden dark:block"
      />
      <img
        src="/mark-light.svg"
        width="32"
        height="32"
        alt=""
        className="dark:hidden"
      />
      TopDevs
    </a>
  );
}
export function StarLink() {
  return (
    <Button asChild variant="ghost" className="max-md:hidden">
      <a href={REPO}>
        <Star className="dark:text-gold" />
        Like it? Star us
      </a>
    </Button>
  );
}
// TOPDEVS, drawn in a contribution graph. Seven rows, as on GitHub.
const letters = [
  "11111 01110 11110 11110 11111 10001 01111",
  "00100 10001 10001 10001 10000 10001 10000",
  "00100 10001 10001 10001 10000 10001 10000",
  "00100 10001 11110 10001 11110 10001 01110",
  "00100 10001 10000 10001 10000 10001 00001",
  "00100 10001 10000 10001 10000 01010 00001",
  "00100 01110 10000 11110 11111 00100 11110",
];
function Sign() {
  const shades = ["", "", "", "", ""];
  letters.forEach((row, y) =>
    ("000" + row.replaceAll(" ", "0") + "000").split("").forEach((on, x) => {
      const mix = (x * 7 + y * 13) % 11;
      shades[+on ? (mix % 3 ? 4 : 3) : mix < 2 ? 1 : 0] +=
        `M${x * 10 + 1} ${y * 10}h6l1 1v6l-1 1h-6l-1-1v-6z`;
    }),
  );
  return (
    <svg viewBox="0 0 468 68" className="block w-full" aria-hidden>
      {shades.map((d, i) => (
        <path key={i} d={d} fill={`var(--heat-${i})`} />
      ))}
    </svg>
  );
}
const groups: [string, [string, string][]][] = [
  ["Lists", views.map(([key, label]) => [label, "/#" + key])],
  [
    "Help",
    [
      ["Ranking factors", "/ranking-factors"],
      ["FAQs", "/#faq"],
      ["Opt out", OPT_OUT],
      ["Report a problem", REPO + "/issues/new"],
    ],
  ],
  [
    "Project",
    [
      ["Source on GitHub", REPO],
      ["Contribute", CONTRIBUTE],
      ["llms.txt", "/llms.txt"],
    ],
  ],
];
function Links({ group: [title, links] }: { group: (typeof groups)[number] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-base">{title}</h2>
      <ul className="mt-2 text-sm text-muted-foreground">
        {links.map(([label, href]) => (
          <li key={label}>
            <a
              href={href}
              className="inline-block py-1.5 underline-offset-4 hover:text-foreground hover:underline"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
export function Footer() {
  return (
    <footer className="border-t bg-card max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Sign />
            <p className="mt-6 max-w-md text-lg leading-snug font-medium text-pretty">
              A new race for Sri Lankan developers every Monday. Your next
              commit counts.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
            <Links group={groups[0]} />
            <div className="space-y-8 sm:contents">
              <Links group={groups[1]} />
              <Links group={groups[2]} />
            </div>
          </div>
        </div>
        <p className="mt-10 border-t pt-6 text-sm text-pretty text-muted-foreground">
          Inspired by{" "}
          <a
            className="underline underline-offset-4 hover:text-foreground"
            href="https://github.com/ktauchathuranga/devrank-lk"
          >
            DevRank LK
          </a>{" "}
          by Ashen Chathuranga. Built on public GitHub data, and not part of
          GitHub.
        </p>
      </div>
    </footer>
  );
}
