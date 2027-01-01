"use client";
import Theme from "./theme";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  Star,
  GitCommitHorizontal,
  GitPullRequest,
  Users,
  BookOpen,
  X,
  RefreshCw,
  Trophy,
  ExternalLink,
  CodeXml,
  ChevronDown,
  GitBranch,
} from "lucide-react";
import { motion } from "motion/react";
import { BarChart, Bar, Tooltip, XAxis, ResponsiveContainer } from "recharts";
const api = process.env.NEXT_PUBLIC_WORKER_URL || "";
type Person = {
  source?: string;
  dormant?: boolean;
  login: string;
  name?: string;
  avatar_url?: string;
  bio?: string;
  top_languages?: string[];
  followers?: number;
  commits_this_year?: number;
  prs_this_year?: number;
  issues_this_year?: number;
  total_stars?: number;
};
const metrics = [
  ["Score", "score", null],
  ["Commits", "commits_this_year", GitCommitHorizontal],
  ["PRs", "prs_this_year", GitPullRequest],
  ["Stars", "total_stars", Star],
  ["Followers", "followers", Users],
] as const;
type Metric = (typeof metrics)[number][1];
const colors: Record<string, string> = {
  TypeScript: "#367ac2",
  Python: "#4385aa",
  JavaScript: "#e8bc28",
  Java: "#bc6931",
  Dart: "#12b4ce",
  Go: "#0db0bb",
  PHP: "#8276b1",
  Rust: "#d07855",
  HTML: "#ea643e",
  Kotlin: "#a466dd",
};
function raw(p: Person) {
  return (
    (p.commits_this_year || 0) * 3 +
    (p.prs_this_year || 0) * 5 +
    (p.issues_this_year || 0) * 2 +
    (p.total_stars || 0) * 4 +
    (p.followers || 0)
  );
}
function Avatar({ p }: { p: Person }) {
  const [error, set] = useState(false);
  return error ? (
    <span className="avatar">{p.login[0].toUpperCase()}</span>
  ) : (
    <img
      loading="lazy"
      className="avatar"
      alt=""
      onError={() => set(true)}
      src={p.avatar_url || "https://github.com/" + p.login + ".png?size=96"}
    />
  );
}
export default function Home() {
  const [limit, more] = useState(50);
  const [people, set] = useState<Person[]>([]),
    [ready, enable] = useState(false),
    [date, stamp] = useState(""),
    [status, say] = useState("Loading rankings…"),
    [search, find] = useState(""),
    [language, choose] = useState("All languages"),
    [dormant, view] = useState(false),
    [metric, sort] = useState<Metric>("score"),
    [reverse, flip] = useState(false),
    [modal, show] = useState<Person | string>("");
  const dialog = useRef<HTMLDialogElement>(null);
  async function load() {
    try {
      const params = new URLSearchParams(location.search);
      const joined = params.get("joined");
      const msg = params.has("error")
        ? "GitHub sign-in failed. Please try again."
        : joined
          ? "Welcome! Your " +
            (joined === "pending" ? "stats are queued." : "profile is listed.")
          : "";
      if (msg) history.replaceState(null, "", "/");
      const r = await fetch(api + "/api/board");
      if (!r.ok) throw Error();
      const data = (await r.json()) as {
        people: Person[];
        ready: boolean;
        updated: string;
      };
      set(data.people);
      enable(data.ready);
      stamp(data.updated);
      say(msg);
    } catch {
      say("Could not load the leaderboard. Please retry.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => more(50), [search, language, dormant, metric, reverse]);
  const max = Math.max(1, ...people.filter((p) => !p.dormant).map(raw));
  const rows = people
    .filter((p) => !!p.dormant === dormant)
    .map((p) => ({
      ...p,
      score:
        p.commits_this_year == null
          ? undefined
          : Math.min(1000, Math.round((raw(p) * 1000) / max)),
    }))
    .sort(
      (a, b) =>
        raw(b) - raw(a) || Number(b.score != null) - Number(a.score != null),
    )
    .map((p, i) => ({ ...p, rank: dormant || p.score == null ? 0 : i + 1 }));
  const visible = rows
    .filter(
      (p) =>
        (language === "All languages" || p.top_languages?.includes(language)) &&
        [p.login, p.name]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().replace(/^@/, "").toLowerCase()),
    )
    .sort((a, b) =>
      a[metric] == null
        ? Number(b[metric] != null)
        : b[metric] == null
          ? -1
          : (b[metric]! - a[metric]!) * (reverse ? -1 : 1),
    );
  const langs = [
    ...new Set(people.flatMap((p) => p.top_languages || [])),
  ].sort();
  return (
    <>
      <header>
        <nav>
          <a href="/" className="logo">
            <img src="/icon.svg" width="34" alt="" />
            TopDevs
          </a>
          <span className="active">
            <Trophy />
            Leaderboard
          </span>
          <button
            aria-label="How it works"
            className="help"
            onClick={() => show("rules")}
          >
            <BookOpen />
            <span>How it works</span>
          </button>
          <Theme />
          <button
            className="primary"
            onClick={() => show("join")}
          >
            <GitBranch />
            Join with GitHub
          </button>
        </nav>
      </header>
      <main>
        <section>
          <h1>Sri Lanka’s developer rankings</h1>
          <div className="stats">
            <Users />
            {people.length} developers <i /> <RefreshCw />{" "}
            {date
              ? "Updated " +
                new Date(date).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })
              : "Waiting for data"}
          </div>
        </section>
        <div className="tools">
          <h2>
            <span className="prompt">&gt;_</span> Leaderboard
          </h2>
          <label>
            <Search />
            <input
              aria-label="Search developers"
              placeholder="Search developers…"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <label>
            <CodeXml />
            <select
              aria-label="Filter by language"
              value={language}
              onChange={(e) => choose(e.target.value)}
            >
              {["All languages", ...langs].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <label>
            <select
              aria-label="Filter by activity"
              value={dormant ? "Dormant" : "Active"}
              onChange={(e) => view(e.target.value === "Dormant")}
            >
              <option>Active</option>
              <option>Dormant</option>
            </select>
            <ChevronDown />
          </label>
        </div>
        {status && (
          <p role="status">
            {status}{" "}
            {status.includes("retry") && <button onClick={load}>Retry</button>}
          </p>
        )}
        <div className="board">
          <div className="row head">
            <span>Rank</span>
            <span>Developer</span>
            <span>Language</span>
            {metrics.map(([name, key, Icon]) => (
              <button
                key={key}
                className={metric === key ? "chosen" : ""}
                onClick={() => {
                  flip(metric === key ? !reverse : false);
                  sort(key);
                }}
              >
                {Icon && <Icon />}
                {name}
                {metric === key ? (reverse ? " ↑" : " ↓") : ""}
              </button>
            ))}
          </div>
          {visible.slice(0, limit).map((p) => (
            <button key={p.login} className="row entry" onClick={() => show(p)}>
              <span className={"rank r" + p.rank}>{p.rank || "–"}</span>
              <span className="who">
                <Avatar p={p} />
                <span>
                  <strong>{p.name || p.login}</strong>
                  <em>@{p.login}</em>
                </span>
              </span>
              <span>
                {p.top_languages?.[0] && (
                  <b
                    style={{
                      background: colors[p.top_languages[0]] || "#598775",
                    }}
                  />
                )}
                {p.top_languages?.[0] || "—"}
              </span>
              {metrics.map(([, key]) => (
                <span key={key}>
                  {key === "score" ? (
                    <strong className="score">
                      {p.score?.toLocaleString("en-US") ?? "Pending"}
                    </strong>
                  ) : (
                    (p[key]?.toLocaleString("en-US") ?? "—")
                  )}
                </span>
              ))}
            </button>
          ))}
          {!visible.length && !status && (
            <button
              className="empty"
              onClick={() => {
                find("");
                choose("All languages");
              }}
            >
              No matching developers · Clear filters
            </button>
          )}
        </div>
        {visible.length > limit && (
          <button className="more" onClick={() => more((n) => n + 50)}>
            Load {Math.min(50, visible.length - limit)} more ↓
          </button>
        )}
        <footer>
          Showing {Math.min(limit, visible.length)} of {visible.length}{" "}
          developers · {rows.filter((r) => r.score == null).length} pending stats{" "}
          <a href="https://github.com/ktauchathuranga/devrank-lk">
            Inspired by Ashen Chathuranga’s DevRank LK ↗
          </a>
          <a href="https://github.com/harindujayakody/topdevs">
            Source on GitHub ↗
          </a>
        </footer>
      </main>
      <dialog ref={dialog} onClose={() => show("")}>
        <button className="close" aria-label="Close" onClick={() => show("")}>
          <X />
        </button>
        {modal === "join" ? (
          <>
            <h2>Join TopDevs</h2>
            <p>
              By continuing, you confirm you’re part of Sri Lanka’s developer
              community and agree to list your public GitHub profile and
              activity here. We store your GitHub ID and email for sign-in. Your
              email stays private. To request removal, open an issue in the
              TopDevs repository.
            </p>
            {ready ? (
              <form method="post" action={api + "/api/join"}>
                <button className="primary">Continue with GitHub</button>
              </form>
            ) : (
              <p role="status">GitHub sign-in is coming soon.</p>
            )}
          </>
        ) : modal === "rules" ? (
          <>
            <h2>How it works</h2>
            <p>
              This leaderboard includes community-submitted public GitHub
              profiles. Listing does not imply membership or verified location.
              For corrections or removal, open an issue on GitHub. Join with
              GitHub to enter automatically. Profiles refresh in rotation.
              Pending profiles have no score yet.
            </p>
            <p>
              Each commit earns 3 points, each pull request 5 and each issue 2
              over the past year. We add 4 per star on your top 100 public
              non-fork repositories and 1 per follower.
            </p>
            <p>
              Scores scale to 1,000 for the leader. Rank uses unrounded points.
              This measures public activity.
            </p>
            <p>
              People with no activity in the last 90 days move to the Dormant
              list and are not ranked. They return after new activity, which we
              check weekly, or right away by joining with GitHub.
            </p>
          </>
        ) : typeof modal === "object" ? (
          <>
            <Avatar p={modal} />
            <h2>{modal.name || modal.login}</h2>
            <p>
              {modal.source === "directory"
                ? "Public directory listing · Community submitted"
                : modal.source === "joined"
                  ? "Joined via GitHub"
                  : "Imported from DevRank LK"}
            </p>
            {modal.dormant && <p>Dormant · No activity in the last 90 days</p>}
            <p>{modal.bio || "@" + modal.login}</p>
            <p>{modal.top_languages?.join(" · ")}</p>
            {modal.commits_this_year != null ? (
              <ResponsiveContainer width="100%" height={145}>
                <BarChart
                  data={metrics
                    .map(([name, k]) => ({
                      name,
                      count: k === "score" ? 0 : modal[k],
                    }))
                    .slice(1)}
                >
                  <XAxis dataKey="name" fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#137860" radius={4} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p>Stats pending</p>
            )}
            <motion.a
              whileHover={{ y: -2 }}
              className="primary"
              href={"https://github.com/" + modal.login}
            >
              View GitHub profile <ExternalLink />
            </motion.a>
          </>
        ) : null}
      </dialog>
    </>
  );
}
