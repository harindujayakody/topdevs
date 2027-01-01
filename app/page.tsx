"use client";
import { BookOpen, GitBranch, RotateCw, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Board } from "./board";
import { api, number, rankPeople, type Person, type Weeks } from "./data";
import { Countdown } from "./parts";
import { Podium } from "./podium";
import { Profile } from "./profile";
import Theme from "./theme";
import { PastWinners, WinnersDialog } from "./winners";

const views = [
  ["ranking", "Ranking"],
  ["week", "This week"],
  ["winners", "Past winners"],
  ["all-time", "All-time top 50"],
  ["dormant", "Dormant"],
] as const;
const ANY = "All languages";
const pick = (label: string, key: string) => ({ label, key });
const overall = [
  pick("Score", "score"),
  pick("Commits", "commits_this_year"),
  pick("PRs", "prs_this_year"),
  pick("Stars", "total_stars"),
  pick("Followers", "followers"),
];
const weekly = [
  pick("Points", "points"),
  pick("Commits", "commits"),
  pick("PRs", "prs"),
  pick("Issues", "issues"),
];
const allTime = [
  pick("Commits", "total_commits"),
  pick("PRs", "total_prs"),
  pick("Issues", "total_issues"),
  pick("Stars", "total_stars"),
  pick("Followers", "followers"),
];
function Failed({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border bg-card px-6 py-14 text-center"
    >
      <p>This list could not be loaded.</p>
      <Button variant="outline" className="mt-4" onClick={retry}>
        <RotateCw /> Try again
      </Button>
    </div>
  );
}
// Without storage, stay quiet instead of announcing on every visit.
function announced(week: string) {
  try {
    return localStorage.getItem("winners") === week;
  } catch {
    return true;
  }
}
export default function Home() {
  const [people, set] = useState<Person[]>([]);
  const [weeks, setWeeks] = useState<Weeks | null>(null);
  const [ready, enable] = useState(false);
  const [date, stamp] = useState("");
  const [state, move] = useState<"loading" | "failed" | "done">("loading");
  const [message, say] = useState("");
  const [view, go] = useState<string>("ranking");
  const [search, find] = useState("");
  const [language, choose] = useState(ANY);
  const [dormant, setDormant] = useState<Person[] | null | "failed">(null);
  const [modal, show] = useState("");
  // Keep the closing dialog's content while it fades out.
  const last = useRef("");
  if (modal) last.current = modal;
  const content = last.current;
  const opener = useRef<Element | null>(null);
  function open(next: string) {
    opener.current = document.activeElement;
    show(next);
  }

  async function load() {
    move("loading");
    const params = new URLSearchParams(location.search);
    const joined = params.get("joined");
    const note = params.has("error")
      ? "GitHub sign-in failed. Please try again."
      : joined
        ? "Welcome! Your " +
          (joined === "pending" ? "stats are queued." : "profile is listed.")
        : "";
    if (note) {
      say(note);
      history.replaceState(null, "", "/");
    }
    try {
      // The weekly race is extra: the ranking still loads without it.
      const [board, race] = await Promise.all([
        fetch(api + "/api/board"),
        fetch(api + "/api/weeks")
          .then((r) => (r.ok ? (r.json() as Promise<Weeks>) : null))
          .catch(() => null),
      ]);
      if (!board.ok) throw Error();
      const data = (await board.json()) as {
        people: Person[];
        ready: boolean;
        updated: string;
      };
      set(data.people);
      enable(data.ready);
      stamp(data.updated);
      setWeeks(race);
      move("done");
      if (
        race?.past[0] &&
        !note &&
        // Counting a finished week takes a while, so an older one may still be first.
        Date.parse(race.week) - Date.parse(race.past[0].week) === 7 * 864e5 &&
        !announced(race.past[0].week)
      )
        show((open) => open || "winners");
    } catch {
      move("failed");
    }
  }
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (views.some(([key]) => key === hash)) go(hash);
    void load();
  }, []);

  // Dormant people load only when a view needs them.
  const ranked = useMemo(() => {
    const active = new Set(people.map((p) => p.login));
    const rest = Array.isArray(dormant) ? dormant : [];
    return rankPeople([...people, ...rest.filter((p) => !active.has(p.login))]);
  }, [people, dormant]);
  const byLogin = useMemo(
    () => new Map(ranked.map((p) => [p.login, p])),
    [ranked],
  );
  const total = useMemo(() => ranked.filter((p) => p.rank).length, [ranked]);
  const languages = useMemo(
    () => [...new Set(ranked.flatMap((p) => p.top_languages || []))].sort(),
    [ranked],
  );
  const shown = useMemo(() => {
    const text = search.trim().replace(/^@/, "").toLowerCase();
    return ranked.filter(
      (p) =>
        !!p.dormant === (view === "dormant") &&
        (language === ANY || p.top_languages?.includes(language)) &&
        `${p.login} ${p.name || ""}`.toLowerCase().includes(text),
    );
  }, [ranked, search, language, view]);
  const race = useMemo(
    () =>
      (weeks?.people || []).map((p, i) => ({
        ...p,
        rank: i + 1,
        top_languages: byLogin.get(p.login)?.top_languages,
      })),
    [weeks, byLogin],
  );
  const person = content.startsWith("@")
    ? byLogin.get(content.slice(1))
    : undefined;
  const missing = content.startsWith("@") && !person;
  const needDormant =
    state === "done" && (view === "dormant" || view === "all-time" || missing);
  useEffect(() => {
    if (!needDormant || dormant) return;
    fetch(api + "/api/board/dormant")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(
        (d) => setDormant((d as { people: Person[] }).people),
        () => setDormant("failed"),
      );
  }, [needDormant, dormant]);
  useEffect(() => {
    document
      .querySelector("[role=tab][data-state=active]")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [view, state]);
  const latest = weeks?.past[0];
  const openPerson = (login: string) => open("@" + login);
  const filtered = !!search || language !== ANY;

  const list = (
    <>
      <div className="mt-8 mb-3 flex flex-wrap gap-2 md:mb-4">
        <div className="relative w-full sm:mr-auto sm:w-72">
          <Search
            aria-hidden
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search developers"
            placeholder="Search name or handle"
            value={search}
            onChange={(e) => find(e.target.value)}
            className="bg-card pl-9"
          />
        </div>
        <Select value={language} onValueChange={choose}>
          <SelectTrigger aria-label="Filter by language" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="max-h-80">
            {[ANY, ...languages].map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Board
        rows={shown}
        columns={overall}
        onOpen={openPerson}
        empty={
          <>
            <p>
              No {view === "dormant" ? "dormant" : "active"} developers match
              these filters.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => {
                find("");
                choose(ANY);
              }}
            >
              Clear filters
            </Button>
          </>
        }
      />
    </>
  );
  const waiting =
    dormant === "failed" ? (
      <Failed retry={() => setDormant(null)} />
    ) : (
      <div role="status" aria-label="Loading developers">
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <a
            href="/"
            className="mr-auto flex items-center gap-2.5 font-heading text-lg font-semibold tracking-tight"
          >
            <img
              src="/mark-dark.svg"
              width="34"
              height="34"
              alt=""
              className="hidden dark:block"
            />
            <img
              src="/mark-light.svg"
              width="34"
              height="34"
              alt=""
              className="dark:hidden"
            />
            TopDevs
          </a>
          <Button
            variant="ghost"
            aria-label="How it works"
            onClick={() => open("rules")}
          >
            <BookOpen />
            <span className="hidden sm:inline">How it works</span>
          </Button>
          <Theme />
          <Button onClick={() => open("join")}>
            <GitBranch />
            <span>
              Join<span className="hidden sm:inline"> with GitHub</span>
            </span>
          </Button>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <section className="flex flex-col justify-between gap-6 pt-8 pb-8 sm:pt-12 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl leading-tight sm:text-4xl">
              Sri Lankan developers, ranked by GitHub activity
            </h1>
            <p className="mt-3 text-muted-foreground">
              {state === "done" ? (
                <>
                  <span className="font-mono text-foreground">
                    {number(people.length)}
                  </span>{" "}
                  developers on the board, updated{" "}
                  {new Date(date).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    timeZone: "Asia/Colombo",
                  })}
                </>
              ) : (
                "Public GitHub activity, counted every day"
              )}
            </p>
          </div>
          <Countdown />
        </section>
        {message && (
          <p role="status" className="mb-6 rounded-xl border bg-card px-4 py-3">
            {message}
          </p>
        )}
        {state === "failed" ? (
          <Failed retry={load} />
        ) : state === "loading" ? (
          <div role="status" aria-label="Loading rankings">
            <Skeleton className="h-10 w-full max-w-md" />
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-36 rounded-2xl sm:h-52" />
              ))}
            </div>
            <Skeleton className="mt-8 h-96 rounded-2xl" />
          </div>
        ) : (
          <Tabs
            value={view}
            onValueChange={(next) => {
              go(next);
              history.replaceState(null, "", "#" + next);
            }}
            className="gap-8"
          >
            <div className="-mx-4 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
              <TabsList variant="line" className="h-11! gap-4 p-0 sm:gap-5">
                {views.map(([key, label]) => (
                  <TabsTrigger
                    key={key}
                    value={key}
                    className="px-0 text-sm after:bottom-0! sm:text-base"
                  >
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="ranking">
              {!filtered && (
                <Podium
                  unit="score"
                  onOpen={openPerson}
                  places={ranked.slice(0, 3).map((p) => ({
                    ...p,
                    value: p.score || 0,
                    facts: [
                      ["commits", p.commits_this_year || 0],
                      ["PRs", p.prs_this_year || 0],
                      ["stars", p.total_stars || 0],
                    ],
                  }))}
                />
              )}
              {list}
            </TabsContent>
            <TabsContent value="week" className="space-y-8">
              {race.length >= 3 && (
                <Podium
                  unit="points"
                  onOpen={openPerson}
                  places={race.slice(0, 3).map((p) => ({
                    ...p,
                    value: p.points,
                    facts: [
                      ["commits", p.commits],
                      ["PRs", p.prs],
                      ["issues", p.issues],
                    ],
                  }))}
                />
              )}
              {weeks ? (
                <div>
                  <p className="mb-4 max-w-prose text-muted-foreground">
                    Everyone starts from zero each Monday. Arrows compare with
                    last week’s final places.
                  </p>
                  <Board
                    rows={race}
                    columns={weekly}
                    onOpen={openPerson}
                    empty="Counting for this week has just started. Check back in an hour."
                  />
                </div>
              ) : (
                <Failed retry={load} />
              )}
            </TabsContent>
            <TabsContent value="winners">
              {!weeks ? (
                <Failed retry={load} />
              ) : weeks.past.length ? (
                <>
                  <p className="mb-6 max-w-prose text-muted-foreground">
                    The top 10 of each finished week, by points earned in that
                    week only.
                  </p>
                  <PastWinners past={weeks.past} onOpen={openPerson} />
                </>
              ) : (
                <p className="rounded-2xl border bg-card px-6 py-14 text-center text-muted-foreground">
                  Past weeks are still being counted. The first winners appear
                  here when that finishes.
                </p>
              )}
            </TabsContent>
            <TabsContent value="all-time">
              <p className="mb-4 max-w-prose text-muted-foreground">
                Totals since each person joined GitHub, with no score involved.
                Pick a column to rank by it.
              </p>
              {Array.isArray(dormant) ? (
                <Board
                  byRank
                  max={50}
                  rows={ranked}
                  columns={allTime}
                  onOpen={openPerson}
                  empty="All-time totals are still being collected. They fill in over the next day."
                />
              ) : (
                waiting
              )}
            </TabsContent>
            <TabsContent value="dormant">
              <p className="max-w-prose text-muted-foreground">
                No public activity in the last 90 days, so not ranked. New
                activity brings people back.
              </p>
              {Array.isArray(dormant) ? (
                list
              ) : (
                <div className="mt-6">{waiting}</div>
              )}
            </TabsContent>
          </Tabs>
        )}
        <section className="mt-16 max-w-prose space-y-3 leading-relaxed text-muted-foreground">
          <h2 className="text-xl text-foreground">
            About this list of Sri Lankan developers
          </h2>
          <p>
            TopDevs counts public commits, pull requests, issues, stars and
            followers for Sri Lankan developers on GitHub. The overall ranking
            covers the past year. The weekly race starts from zero every Monday
            at 5:30 AM.
          </p>
          <p>
            Most profiles came from community-submitted lists, so being here
            doesn’t mean someone signed up. Join with GitHub to confirm yours,
            or{" "}
            <a
              className="underline underline-offset-4 hover:text-foreground"
              href="https://github.com/harindujayakody/topdevs/issues/new"
            >
              open an issue
            </a>{" "}
            to have a profile corrected or removed.
          </p>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-8 text-sm text-muted-foreground sm:px-6 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-foreground">
          <p>
            Inspired by{" "}
            <a href="https://github.com/ktauchathuranga/devrank-lk">
              DevRank LK
            </a>{" "}
            by Ashen Chathuranga
          </p>
          <p>
            <a href="https://github.com/harindujayakody/topdevs">
              Source on GitHub
            </a>
          </p>
        </div>
      </footer>
      {latest && (
        <WinnersDialog
          latest={latest}
          open={modal === "winners"}
          onClose={() => {
            try {
              localStorage.setItem("winners", latest.week);
            } catch {}
            show("");
          }}
        />
      )}
      <Dialog
        open={!!modal && modal !== "winners"}
        onOpenChange={(next) => !next && show("")}
      >
        <DialogContent
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (opener.current instanceof HTMLElement) opener.current.focus();
          }}
          className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto rounded-2xl sm:max-w-2xl [&>button:last-child]:top-2 [&>button:last-child]:right-2 [&>button:last-child]:grid [&>button:last-child]:size-10 [&>button:last-child]:place-items-center"
        >
          {person ? (
            <Profile p={person} ranked={total} />
          ) : missing ? (
            <>
              <DialogTitle className="truncate pr-8 font-heading text-xl">
                {content}
              </DialogTitle>
              <DialogDescription role="status">
                {dormant === null
                  ? "Loading profile"
                  : dormant === "failed"
                    ? "This profile could not be loaded. Please try again."
                    : "This person is no longer on the board."}
              </DialogDescription>
            </>
          ) : content === "join" ? (
            <>
              <DialogTitle className="font-heading text-xl">
                Join TopDevs
              </DialogTitle>
              <DialogDescription className="text-base leading-relaxed">
                By continuing, you confirm you’re part of Sri Lanka’s developer
                community and agree to list your public GitHub profile and
                activity here. We store your GitHub ID and email for sign-in.
                Your email stays private. To request removal, open an issue in
                the TopDevs repository.
              </DialogDescription>
              {ready ? (
                <form method="post" action={api + "/api/join"}>
                  <Button size="lg" className="w-full sm:w-auto">
                    Continue with GitHub
                  </Button>
                </form>
              ) : (
                <p role="status">GitHub sign-in is coming soon.</p>
              )}
            </>
          ) : (
            <>
              <DialogTitle className="font-heading text-xl">
                How it works
              </DialogTitle>
              <DialogDescription className="sr-only">
                How scores, weeks and listings work
              </DialogDescription>
              <div className="space-y-5 leading-relaxed text-muted-foreground [&_h3]:mb-1 [&_h3]:text-base [&_h3]:text-foreground">
                <section>
                  <h3>Overall score</h3>
                  <p>
                    Each commit earns 3 points, each pull request 5 and each
                    issue 2 over the past year. We add 4 per star on your top
                    100 public non-fork repositories and 1 per follower. Scores
                    scale to 1,000 for the leader. Arrows show places gained or
                    lost since Monday.
                  </p>
                </section>
                <section>
                  <h3>This week</h3>
                  <p>
                    Weeks run from Monday 5:30 AM to Monday 5:30 AM, Sri Lanka
                    time. Only that week’s commits, pull requests and issues
                    earn points. At most 200 commits and 50 pull requests count
                    per person, so automated activity can’t run away with it.
                  </p>
                </section>
                <section>
                  <h3>Dormant</h3>
                  <p>
                    People with no activity in the last 90 days move to the
                    Dormant tab and are not ranked. They return after new
                    activity, which we check weekly, or right away by joining
                    with GitHub.
                  </p>
                </section>
                <section>
                  <h3>Listings</h3>
                  <p>
                    This leaderboard includes community-submitted public GitHub
                    profiles. Listing does not imply membership or verified
                    location. For corrections or removal, open an issue on
                    GitHub. Profiles refresh in rotation, and pending ones have
                    no score yet. This measures public activity, not skill.
                  </p>
                </section>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
