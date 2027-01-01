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
type Person = {
  source?: string;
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
    [metric, sort] = useState<Metric>("score"),
    [reverse, flip] = useState(false),
    [modal, show] = useState<Person | string>(""),
    [busy, wait] = useState(false),
    [signed, sign] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  async function load() {
    try {
      const api = process.env.NEXT_PUBLIC_WORKER_URL || location.origin;
      const remote = api !== location.origin;
      const params = new URLSearchParams(location.search);
      let msg = params.has("error") ? "GitHub sign-in failed." : "";
      if (!remote && params.has("joined")) {
        const r = await fetch("/api/enroll", { method: "POST" });
        const a = (await r.json()) as { login: string; pending: boolean };
        msg = r.ok
          ? "Welcome, @" +
            a.login +
            (a.pending
              ? "! Your stats are queued."
              : "! Your profile is listed.")
          : "Registration failed. Please sign in again.";
      }
      if (params.has("error") || params.has("joined"))
        history.replaceState(null, "", "/");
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
      if (params.has("start") && !remote) show("join");
      if (data.ready && !remote)
        sign(
          !!(
            (await (await fetch("/api/auth/get-session")).json()) as {
              user?: unknown;
            }
          )?.user,
        );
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
  async function login() {
    const api = process.env.NEXT_PUBLIC_WORKER_URL;
    if (api && api !== location.origin) {
      location.assign(api + "/?start=1");
      return;
    }
    wait(true);
    try {
      const r = await fetch(
        "/api/auth/" + (signed ? "sign-out" : "sign-in/social"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            signed
              ? {}
              : {
                  provider: "github",
                  callbackURL: location.origin + "/?joined=1",
                  errorCallbackURL: location.origin + "/?error=login",
                },
          ),
        },
      );
      if (!r.ok) throw Error();
      if (signed) {
        sign(false);
        show("");
        say("Signed out.");
      } else location.assign(((await r.json()) as { url: string }).url);
    } catch {
      show("");
      say("Sign-in request failed. Please try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => more(50), [search, language, metric, reverse]);
  const max = Math.max(1, ...people.map(raw));
  const rows = people
    .map((p) => ({
      ...p,
      score:
        p.commits_this_year == null
          ? undefined
          : Math.round((raw(p) * 1000) / max),
    }))
    .sort(
      (a, b) =>
        raw(b) - raw(a) || Number(b.score != null) - Number(a.score != null),
    )
    .map((p, i) => ({ ...p, rank: p.score == null ? 0 : i + 1 }));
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
            onClick={() =>
              signed ||
              (ready &&
                process.env.NEXT_PUBLIC_WORKER_URL &&
                process.env.NEXT_PUBLIC_WORKER_URL !== location.origin)
                ? login()
                : show("join")
            }
          >
            <GitBranch />
            {signed ? "Sign out" : "Join with GitHub"}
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
                      {p.rank ? p.score?.toLocaleString("en-US") : "Pending"}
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
          developers · {rows.filter((r) => !r.rank).length} pending stats{" "}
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
              <button disabled={busy} className="primary" onClick={login}>
                Continue with GitHub
              </button>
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
