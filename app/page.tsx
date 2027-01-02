"use client";
import { BookOpen, RotateCw, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { preload } from "react-dom";
import { cn } from "cn";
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
import {
  api,
  get,
  number,
  useList,
  WORK,
  type Column,
  type Entry,
  type Front,
  type Person,
  type Project,
  type Weeks,
} from "./data";
import { BottomBar, Drawer } from "./drawer";
import { Faq } from "./faq";
import { Brand, Footer, StarLink } from "./frame";
import { Avatar, WeekClock } from "./parts";
import { Profile } from "./profile";
import { Rules } from "./rules";
import Theme from "./theme";
import { Projects } from "./projects";
import { views } from "./views";
import { PastWinners, WinnersDialog } from "./winners";

const ANY = "All languages";
const pick = (label: string, key: string, unit: string): Column => ({
  label,
  key,
  unit,
});
const commits = pick("Commits", "commits", "commits");
const prs = pick("PRs", "prs", "PRs");
const issues = pick("Issues", "issues", "issues");
const reviews = pick("Reviews", "reviews", "reviews");
const stars = pick("Stars", "stars", "stars");
const followers = pick("Followers", "followers", "followers");
const points = pick("Points", "points", "points");
const yearly = [commits, prs, stars, followers];
const weekly = [points, commits, prs, issues, reviews];
const allTime = [commits, prs, issues, stars, followers];
const joined: Column = { label: "Joined", key: "joined", date: true };
// What the ranking can be narrowed to, and its heading on phones.
const spans = [
  ["week", "This week", views[0][1]],
  ["today", "Today", "Today’s best"],
  ["new", "New members", "New members"],
] as const;
const streak = [
  pick("Best", "best", "days in a row"),
  pick("Current", "current", "days and counting"),
];

function Failed({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-md border bg-card px-6 py-14 text-center"
    >
      <p>This list could not be loaded.</p>
      <Button variant="outline" className="mt-4" onClick={retry}>
        <RotateCw /> Try again
      </Button>
    </div>
  );
}
// The shape of the real list, so nothing jumps when people arrive.
function Loading({ leaders }: { leaders?: boolean }) {
  return (
    <div role="status" aria-label="Loading developers">
      {leaders && (
        <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {[1, 2, 3].map((place) => (
            <div
              key={place}
              className={cn(
                "grid gap-x-10 gap-y-3.5 rounded-lg border bg-card p-4 sm:p-5",
                place === 1 && "lg:col-span-2 lg:grid-cols-2 lg:items-center",
              )}
            >
              <div className="flex items-center gap-4 sm:gap-5">
                <Skeleton className="h-16 w-10" />
                <Skeleton
                  className={cn(
                    "rounded-full",
                    place === 1 ? "size-16 sm:size-24" : "size-14 sm:size-16",
                  )}
                />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-7 w-4/5 max-w-64" />
                  <Skeleton className="h-4 w-1/2 max-w-36" />
                </div>
              </div>
              <div>
                <Skeleton
                  className={place === 1 ? "h-9 w-44 sm:h-12" : "h-9 w-36"}
                />
                <Skeleton className="mt-3 aspect-[528/68] w-full" />
                <Skeleton className="mt-3 h-5 w-56" />
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-md border bg-card">
        <div className="h-12 border-b bg-muted" />
        {Array.from({ length: 10 }, (_, i) => (
          <div
            key={i}
            className="flex h-22 items-center gap-3 border-b px-3 last:border-0 sm:px-6 md:h-17"
          >
            <Skeleton className="h-5 w-6 sm:mr-14" />
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5 max-w-44" />
              <Skeleton className="h-3 w-2/5 max-w-28" />
            </div>
            <Skeleton className="hidden h-4 w-24 md:block" />
            <Skeleton className="h-5 w-14" />
          </div>
        ))}
      </div>
    </div>
  );
}
function Intro({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 max-w-prose text-sm text-muted-foreground sm:text-base">
      {children}
    </p>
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
  // Ask for the lists while the scripts are still loading.
  if (api)
    for (const path of ["/api/board", "/api/weeks"])
      preload(api + path, { as: "fetch", crossOrigin: "anonymous" });
  const [front, set] = useState<Front | null>(null);
  const [weeks, setWeeks] = useState<Weeks | null>(null);
  const [state, move] = useState<"loading" | "failed" | "done">("loading");
  const [message, say] = useState("");
  const [view, go] = useState<string>("week");
  const [search, find] = useState("");
  const [language, choose] = useState(ANY);
  const [span, narrow] = useState<(typeof spans)[number][0]>("week");
  const [whole, want] = useState(false);
  const [modal, show] = useState("");
  // Who joined from this browser. Only a label: it gives no access to anything.
  const [me, remember] = useState("");
  // Keep the closing dialog's content while it fades out.
  const last = useRef("");
  if (modal) last.current = modal;
  const content = last.current;
  const lists = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  function open(next: string) {
    opener.current = document.activeElement;
    show(next);
  }

  async function load() {
    move("loading");
    const params = new URLSearchParams(location.search);
    const joined = params.get("joined");
    const as = params.get("as") || "";
    try {
      if (joined && /^[a-z\d-]{1,39}$/i.test(as))
        localStorage.setItem("me", as);
      remember(localStorage.getItem("me") || "");
    } catch {
      remember(joined ? as : "");
    }
    const note = params.has("error")
      ? "GitHub sign-in failed. Please try again."
      : joined
        ? "Welcome! Your " +
          (joined === "pending"
            ? "stats are queued."
            : "profile will show within 30 minutes.")
        : "";
    if (note) {
      say(note);
      history.replaceState(null, "", "/");
    }
    try {
      // The weekly race is extra: the ranking still loads without it.
      const [board, race] = await Promise.all([
        get<Front>("/api/board", !!joined),
        get<Weeks>("/api/weeks", !!joined).catch(() => null),
        // A placeholder that flashes past looks broken, so it stays until 0.9 s after opening.
        new Promise((done) => setTimeout(done, 900 - performance.now())),
      ]);
      set(board);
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
    function follow(e?: Event) {
      // Before the two lists became one, this week's ranking lived at #ranking.
      const hash = location.hash.slice(1).replace("ranking", "week") || "week";
      if (!views.some(([key]) => key === hash)) return;
      go(hash);
      if (e) lists.current?.scrollIntoView();
    }
    follow();
    void load();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  useEffect(() => {
    document
      .querySelector("[role=tab][data-state=active]")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [view, state]);

  const done = state === "done";
  const text = search.trim().replace(/^@/, "").toLowerCase();
  const filtered = !!text || language !== ANY;
  const login = content.startsWith("@") ? content.slice(1) : "";
  const inFront = front?.people.find((p) => p.login === login);
  const [all, retryAll] = useList(
    "/api/board/all",
    done &&
      ((view === "week" && (whole || filtered || span !== "week")) ||
        (!!login && !inFront)),
  );
  const inAll = Array.isArray(all) && all.find((p) => p.login === login);
  const [members, retryMembers] = useList(
    "/api/board/new",
    done && view === "week" && span === "new",
  );
  const [dormant, retryDormant] = useList(
    "/api/board/dormant",
    done && (view === "dormant" || (!!login && !!all && !inFront && !inAll)),
  );
  const [records, retryRecords] = useList(
    "/api/records",
    done && (view === "streaks" || view === "all-time"),
  );
  const [projects, retryProjects] = useList(
    "/api/projects",
    done && view === "projects",
  );
  const todays = useMemo(
    () =>
      Array.isArray(all)
        ? all
            .filter((p) => p.gained)
            .sort((a, b) => b.gained! - a.gained!)
            .map((p, i) => ({
              ...p,
              rank: i + 1,
              points: p.gained,
              ...Object.fromEntries(WORK.map((key, i) => [key, p.today?.[i]])),
              // Only today's work belongs here.
              streak: undefined,
              gained: 0,
              today: null,
              was: null,
              race: undefined,
            }))
        : all,
    [all],
  );
  const newest = useMemo(() => {
    if (!Array.isArray(members) || !Array.isArray(all))
      return members === "failed" ? members : all === "failed" ? all : null;
    const listed = new Map(all.map((p) => [p.login, p]));
    return members.map((p) => ({ ...p, ...listed.get(p.login) }));
  }, [members, all]);
  const person = (inFront ||
    inAll ||
    (Array.isArray(dormant) && dormant.find((p) => p.login === login)) ||
    undefined) as Person | undefined;
  // Whoever was clicked is already on screen, so the profile can open at once.
  const who: Entry | undefined =
    person ||
    [
      ...(weeks?.past.flatMap((w) => w.people) || []),
      ...(Array.isArray(records) ? records : []),
      ...(Array.isArray(projects) ? projects : []),
      ...(Array.isArray(members) ? members : []),
    ].find((p) => p.login === login);

  const source =
    view === "dormant"
      ? dormant
      : span === "today"
        ? todays
        : span === "new"
          ? newest
          : all === "failed"
            ? all
            : (all ?? (filtered ? null : (front?.people ?? null)));
  const shown = useMemo(
    () =>
      Array.isArray(source)
        ? source.filter(
            (p) =>
              (language === ANY || p.languages?.includes(language)) &&
              `${p.login} ${p.name || ""}`.toLowerCase().includes(text),
          )
        : [],
    [source, language, text],
  );
  const latest = weeks?.past[0];
  const openPerson = (login: string) => open("@" + login);

  const tools = (
    <div className="mb-3 flex flex-wrap gap-2">
      {view === "week" && (
        <div
          role="group"
          aria-label="Show"
          className="flex h-10 gap-0.5 rounded-md border bg-muted p-0.75 max-md:w-full"
        >
          {spans.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={span === key}
              onClick={() => narrow(key)}
              className={cn(
                "rounded-sm px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground max-md:flex-auto",
                span === key &&
                  "bg-background font-semibold text-foreground shadow-sm",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Search developers"
          placeholder="Find a developer"
          value={search}
          onChange={(e) => find(e.target.value)}
          className="h-10 bg-card pl-9"
        />
      </div>
      <Select value={language} onValueChange={choose}>
        <SelectTrigger
          aria-label="Filter by language"
          className="h-10! bg-muted"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="end" className="max-h-80">
          {[ANY, ...(front?.languages || [])].map((l) => (
            <SelectItem key={l} value={l}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
  const list = (
    <>
      {tools}
      {source === "failed" ? (
        <Failed
          retry={() => {
            if (view === "dormant") return retryDormant();
            if (all === "failed") retryAll();
            if (members === "failed") retryMembers();
          }}
        />
      ) : !source ? (
        <Loading leaders={view === "week" && span !== "new"} />
      ) : (
        <Board
          key={view + span}
          title={
            view === "week"
              ? spans.find(([key]) => key === span)![2]
              : undefined
          }
          rows={shown}
          columns={
            view === "dormant"
              ? yearly
              : span === "new"
                ? [joined, ...weekly.slice(0, 4)]
                : weekly
          }
          leaders={view === "week" && span !== "new" && !filtered}
          tags={view === "week"}
          reasons={
            view !== "week"
              ? undefined
              : span === "today"
                ? "Earned today"
                : "Earned this week"
          }
          filter={text + language}
          more={
            view === "week" && span === "week" && !all && front!.total > 100
              ? () => want(true)
              : undefined
          }
          onOpen={openPerson}
          empty={
            <>
              <p>
                {filtered || view === "dormant" || span === "week"
                  ? `No ${view === "dormant" ? "dormant" : "active"} developers match.`
                  : span === "today"
                    ? "Nobody has earned points yet today."
                    : "Nobody has joined in the last 30 days."}
              </p>
              {filtered && (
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
              )}
            </>
          }
        />
      )}
    </>
  );
  const record = (columns: Column[], empty: string) =>
    records === "failed" ? (
      <Failed retry={retryRecords} />
    ) : !records ? (
      <Loading leaders />
    ) : (
      <Board
        byRank
        leaders
        rows={records}
        columns={columns}
        onOpen={openPerson}
        empty={empty}
      />
    );

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background">
        <nav className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 max-md:pr-2 sm:px-6">
          <Brand />
          <Button
            variant="ghost"
            className="max-md:hidden"
            onClick={() => open("rules")}
          >
            <BookOpen />
            How it works
          </Button>
          <StarLink />
          <span className="max-md:hidden">
            <Theme />
          </span>
          {me ? (
            <Button
              variant="outline"
              className="pl-1.5 font-semibold"
              aria-label={"Open your profile, " + me}
              disabled={state !== "done"}
              onClick={() => openPerson(me)}
            >
              <Avatar p={{ login: me, id: null }} className="size-6" />
              <span className="hidden max-w-40 truncate sm:inline">{me}</span>
            </Button>
          ) : (
            <Button
              className="font-semibold hover:bg-(--primary-hover)"
              onClick={() => open("join")}
            >
              <span>
                Join<span className="hidden sm:inline"> with GitHub</span>
              </span>
            </Button>
          )}
          <Drawer view={view}>
            {!me && (
              <Button
                size="lg"
                className="w-full text-base font-semibold hover:bg-(--primary-hover)"
                onClick={() => open("join")}
              >
                Join with GitHub
              </Button>
            )}
          </Drawer>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <section className="flex flex-col justify-between gap-x-8 gap-y-4 py-5 lg:flex-row lg:items-end lg:pt-8">
          <div>
            <h1 className="max-w-2xl text-2xl leading-[1.1] font-extrabold sm:text-4xl lg:text-5xl">
              Sri Lankan top developers, ranked by GitHub activity
            </h1>
            <div className="mt-2 min-h-5 text-sm text-muted-foreground sm:text-base lg:mt-3 lg:min-h-6">
              {state === "loading" && !front && (
                <Skeleton className="h-5 w-72 max-w-full" />
              )}
              {front && (
                <>
                  <span className="font-mono font-bold text-foreground">
                    {number(front.ranked)}
                  </span>{" "}
                  ranked
                  {!!front.pending && (
                    <>
                      ,{" "}
                      <span className="font-mono font-bold text-foreground">
                        {number(front.pending)}
                      </span>{" "}
                      waiting for stats
                    </>
                  )}
                  {front.updated && (
                    <span className="max-sm:hidden">
                      {". Updated " +
                        new Date(front.updated).toLocaleTimeString("en-GB", {
                          day: "numeric",
                          month: "long",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Colombo",
                        }) +
                        "."}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
          <WeekClock />
        </section>
        {message && (
          <p
            role="status"
            className="mb-6 rounded-md border bg-muted px-4 py-3"
          >
            {message}
          </p>
        )}
        {state === "failed" ? (
          <Failed retry={load} />
        ) : state === "loading" ? (
          <>
            <Skeleton className="mb-4 h-10 max-w-xl max-md:hidden" />
            <Skeleton className="mb-4 h-10" />
            <Loading leaders />
          </>
        ) : (
          <Tabs
            value={view}
            onValueChange={(next) => {
              go(next);
              history.replaceState(null, "", "#" + next);
            }}
            ref={lists}
            className="scroll-mt-16 gap-4"
          >
            {/* Phones switch lists with the bottom bar and the menu. */}
            {view !== "week" && (
              <h2 className="text-xl md:hidden">
                {views.find(([key]) => key === view)![1]}
              </h2>
            )}
            <div className="overflow-x-auto border-b [scrollbar-width:none] max-md:hidden">
              <TabsList variant="line" className="h-11! gap-1 p-0">
                {views.map(([key, label, , Icon]) => (
                  <TabsTrigger
                    key={key}
                    value={key}
                    className="px-3 text-sm text-muted-foreground after:bottom-0! after:bg-tab! data-[state=active]:font-semibold lg:text-base"
                  >
                    <Icon aria-hidden />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="week">{list}</TabsContent>
            <TabsContent value="streaks">
              <Intro>
                The most days in a row with a GitHub contribution, over the past
                year. Miss a day and the current streak starts again.
              </Intro>
              {record(
                streak,
                "Streaks are still being collected. They fill in as profiles refresh.",
              )}
            </TabsContent>
            <TabsContent value="winners">
              {!weeks ? (
                <Failed retry={load} />
              ) : weeks.past.length ? (
                <PastWinners past={weeks.past} onOpen={openPerson} />
              ) : (
                <p className="rounded-md border bg-card px-6 py-14 text-center text-muted-foreground">
                  The first race ends on Sunday at 11:59 PM, Sri Lanka time. Its
                  top 10 appear here on Monday morning.
                </p>
              )}
            </TabsContent>
            <TabsContent value="all-time">
              <Intro>
                The top 100 by totals since each person joined GitHub. Pick a
                column to rank by it.
              </Intro>
              {record(
                allTime,
                "All-time totals are still being collected. They fill in over the next day.",
              )}
            </TabsContent>
            <TabsContent value="projects">
              <Intro>
                The 100 most starred projects owned by Sri Lankan developers.
                One person can have as many as make the list. Forks and projects
                owned by an organization aren’t included.
              </Intro>
              {projects === "failed" ? (
                <Failed retry={retryProjects} />
              ) : !projects ? (
                <Loading />
              ) : projects.length ? (
                <Projects
                  projects={projects as Project[]}
                  onOpen={openPerson}
                />
              ) : (
                <p className="rounded-md border bg-card px-6 py-14 text-center text-muted-foreground">
                  Projects are still being collected. They fill in as profiles
                  refresh.
                </p>
              )}
            </TabsContent>
            <TabsContent value="dormant">
              <Intro>
                No public activity in the last 60 days, so no points and no
                rank. Numbers cover the past year. New activity brings both
                back.
              </Intro>
              {list}
            </TabsContent>
          </Tabs>
        )}
        <Faq />
      </main>
      <Footer />
      <BottomBar view={view} />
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
          // Start on the popup itself, so no number is picked before anyone asks.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (opener.current instanceof HTMLElement) opener.current.focus();
          }}
          className={cn(
            "max-h-[calc(100dvh-2rem)] grid-cols-1 gap-0 overflow-y-auto rounded-lg bg-card p-0 [scrollbar-width:thin] [&>button:last-child]:top-2 [&>button:last-child]:right-2 [&>button:last-child]:grid [&>button:last-child]:size-10 [&>button:last-child]:place-items-center [&>button:last-child]:opacity-100",
            login ? "sm:max-w-xl" : "sm:max-w-3xl",
          )}
        >
          {login ? (
            <Profile
              who={who || { login, id: null }}
              p={person}
              ranked={front?.ranked || 1}
              failed={
                all === "failed" ||
                dormant === "failed" ||
                (Array.isArray(all) && Array.isArray(dormant))
              }
              onJoin={me ? undefined : () => show("join")}
              onForget={
                login === me
                  ? () => {
                      try {
                        localStorage.removeItem("me");
                      } catch {}
                      remember("");
                      show("");
                    }
                  : undefined
              }
            />
          ) : content === "join" ? (
            <div className="space-y-5 p-6 sm:p-8">
              <DialogTitle className="font-heading text-3xl font-extrabold">
                Join TopDevs
              </DialogTitle>
              <DialogDescription className="text-base leading-relaxed">
                By continuing, you confirm you’re part of Sri Lanka’s developer
                community and agree to list your public GitHub profile and
                activity here. We store your GitHub ID and email for sign-in.
                Your email stays private. You get a verified tick, and you can
                opt out at any time.
              </DialogDescription>
              {front?.ready ? (
                <form method="post" action={api + "/api/join"}>
                  <Button
                    size="lg"
                    className="w-full text-base font-semibold hover:bg-(--primary-hover)"
                  >
                    Continue with GitHub
                  </Button>
                </form>
              ) : (
                <p role="status">GitHub sign-in is coming soon.</p>
              )}
            </div>
          ) : (
            <Rules />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
