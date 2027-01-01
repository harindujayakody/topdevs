import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";

// The parts every page shares.
export function Brand() {
  return (
    <a
      href="/"
      className="mr-auto flex items-center gap-2.5 font-heading text-xl font-extrabold tracking-tight"
    >
      <img
        src="/mark-dark.svg"
        width="36"
        height="36"
        alt=""
        className="hidden dark:block"
      />
      <img
        src="/mark-light.svg"
        width="36"
        height="36"
        alt=""
        className="dark:hidden"
      />
      TopDevs
    </a>
  );
}
export function StarLink() {
  return (
    <Button asChild variant="ghost" className="max-[374px]:hidden">
      <a
        href="https://github.com/harindujayakody/topdevs"
        aria-label="Like it? Star us on GitHub"
      >
        <Star className="dark:text-gold" />
        <span className="hidden md:inline">Like it? Star us</span>
      </a>
    </Button>
  );
}
export function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-8 text-sm text-muted-foreground sm:px-6 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-foreground">
        <p>
          Inspired by{" "}
          <a href="https://github.com/ktauchathuranga/devrank-lk">DevRank LK</a>{" "}
          by Ashen Chathuranga
        </p>
        <p className="flex gap-x-6">
          <a href="/ranking-factors">Ranking factors</a>
          <a href="https://github.com/harindujayakody/topdevs">
            Source on GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}
