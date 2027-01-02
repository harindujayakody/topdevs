import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import query from "./query";
import { claim, github, type Env } from "./github";
import { board, dormant, everyone, join, llms, members, person, projects, records } from "./lists";
import { expire, saved, text, type Source } from "./saved";
import { countOne, countWeek, weeks } from "./weeks";
import { streaks } from "../app/points";
import ignored from "../data/ignored_repos.json";

const WEEK_CRON = "*/1 * * * *";
const SITE = "https://topdevs.web.app";
const REPO = "harindujayakody/topdevs";
// How often each list is rebuilt, and how long a browser may keep it, in seconds.
// D1's free plan reads 5 million rows a day, and nothing loads after that. Rebuilding all of these on time reads about 3.3 million
// with everyone loaded, whatever the traffic. That is also why joining does not rebuild them. Measure before shortening any.
type List = {
  ttl: number;
  fresh: number;
  parts?: boolean;
  build: (e: Env, ready: boolean) => Source | Promise<Source>;
};
const LISTS: Record<string, List> = {
  "/api/board": { ttl: 1200, fresh: 60, build: async (e, ready) => text(await board(e, ready)) },
  "/api/weeks": { ttl: 900, fresh: 60, build: async (e) => text(JSON.stringify(await weeks(e))) },
  "/api/board/all": { ttl: 1800, fresh: 300, parts: true, build: () => everyone() },
  "/api/board/dormant": { ttl: 3600, fresh: 300, parts: true, build: dormant },
  "/api/board/new": { ttl: 1200, fresh: 60, build: async (e) => text(await members(e)) },
  "/api/projects": { ttl: 3600, fresh: 300, build: async (e) => text(await projects(e)) },
  "/api/records": { ttl: 21600, fresh: 300, build: async (e) => text(await records(e)) },
  "/api/llms.txt": { ttl: 1800, fresh: 300, build: async (e) => text(await llms(e)) },
};
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
function auth(e: Env) {
  return betterAuth({
    baseURL: e.BETTER_AUTH_URL,
    secret: e.BETTER_AUTH_SECRET,
    database: drizzleAdapter(drizzle(e.DB, { schema }), {
      provider: "sqlite",
      schema,
    }),
    socialProviders: {
      github: {
        clientId: e.GITHUB_CLIENT_ID,
        clientSecret: e.GITHUB_CLIENT_SECRET,
      },
    },
    trustedOrigins: [SITE],
    onAPIError: { errorURL: SITE + "/?error=login" },
    // Without this, every repeat sign-in stores the GitHub token again.
    account: { accountLinking: { enabled: false }, updateAccountOnSignIn: false },
    databaseHooks: {
      account: {
        create: {
          before: async (a) => ({
            data: { ...a, accessToken: null, refreshToken: null },
          }),
        },
      },
    },
  });
}
// Browsers reuse a copy for `fresh` seconds, then show it while they fetch a newer one.
function open(body: string, edge: number, fresh: number, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": SITE,
      "Cache-Control": fresh
        ? `public, max-age=${fresh}, stale-while-revalidate=600`
        : "no-store",
      "Cloudflare-CDN-Cache-Control": "public, max-age=" + edge,
    },
  });
}
// Commits from every finished calendar year. They no longer change, so count them once.
async function countPast(e: Env, id: string, login: string, since: string) {
  const year = new Date().getUTCFullYear();
  const fields = [];
  for (let y = +since.slice(0, 4); y < year; y++)
    fields.push(
      `y${y}:contributionsCollection(from:"${y}-01-01T00:00:00Z",to:"${y}-12-31T23:59:59Z"){totalCommitContributions}`,
    );
  let commits = 0;
  if (fields.length) {
    const r = await github(
      e,
      `query($login:String!){user(login:$login){${fields.join(" ")}}}`,
      { login },
    );
    if (r.errors || !r.data?.user) throw Error("GitHub history unavailable");
    for (const y of Object.values<any>(r.data.user))
      commits += y.totalCommitContributions;
  }
  await e.DB.prepare(
    "UPDATE developers SET past_commits=?,past_year=? WHERE gid=?",
  )
    .bind(commits, year, id)
    .run();
}
const DAY = 86400;
async function refresh(e: Env, id: string) {
  const login = await claim(e, id);
  const result = await github(e, query, {
    login,
    from: new Date(Date.now() - 60 * DAY * 1000),
    year: new Date().getUTCFullYear() + "-01-01T00:00:00Z",
  });
  const u = result.data?.user;
  if (result.errors || !u || String(u.databaseId) !== id)
    throw Error("GitHub data unavailable");
  const c = u.contributionsCollection;
  function excluded(rows: any[]) {
    return rows.reduce(
      (n, r) =>
        n +
        (ignored.some(
          (i) =>
            i.full_name.toLowerCase() ===
            r.repository.nameWithOwner.toLowerCase(),
        )
          ? r.contributions.totalCount
          : 0),
      0,
    );
  }
  const langs: Record<string, number> = {};
  let stars = 0;
  for (const r of u.repositories.nodes) {
    stars += r.stargazerCount;
    const l = r.primaryLanguage?.name;
    if (l) langs[l] = (langs[l] || 0) + 1;
  }
  // The top 100 projects start well above 10 stars.
  const repos = u.repositories.nodes
    .filter((r: any) => r.stargazerCount >= 10)
    .map((r: any) => ({
      repo: r.name,
      stars: r.stargazerCount,
      language: r.primaryLanguage?.name,
      about: r.description,
    }));
  const dormant = !u.recent.hasAnyContributions;
  const streak = streaks(
    c.contributionCalendar.weeks.flatMap((w: any) =>
      w.contributionDays.map((day: any) => day.contributionCount),
    ),
  );
  const p = {
    dormant,
    login: u.login,
    name: u.name,
    avatar_url: u.avatarUrl,
    bio: u.bio,
    location: u.location,
    followers: u.followers.totalCount,
    public_repos: u.repositories.totalCount,
    commits_this_year:
      c.totalCommitContributions - excluded(c.commitContributionsByRepository),
    prs_this_year:
      c.totalPullRequestContributions -
      excluded(c.pullRequestContributionsByRepository),
    issues_this_year: c.totalIssueContributions,
    commits_since_january: u.year.totalCommitContributions,
    total_prs: u.pullRequests.totalCount,
    total_issues: u.issues.totalCount,
    total_stars: stars,
    best_streak: streak.best,
    current_streak: streak.current,
    top_languages: Object.keys(langs)
      .sort((a, b) => langs[b] - langs[a])
      .slice(0, 3),
  };
  const counted = await e.DB.prepare(
    "UPDATE developers SET profile=?,repos=?,updated=?,attempted=attempted+? WHERE gid=? RETURNING past_year",
  )
    .bind(
      JSON.stringify(p),
      repos.length ? JSON.stringify(repos) : null,
      new Date().toISOString(),
      // Dormant accounts are due again in a week instead of a day.
      dormant ? 6 * DAY : 0,
      id,
    )
    .first<number>("past_year");
  if (counted !== new Date().getUTCFullYear())
    await countPast(e, id, login, u.createdAt).catch(console.error);
}
async function enroll(e: Env, userId: string) {
  const id = await e.DB.prepare(
    "SELECT accountId FROM account WHERE userId=? AND providerId='github'",
  )
    .bind(userId)
    .first<string>("accountId");
  if (!id || !/^\d+$/.test(id)) throw Error("Missing GitHub identity");
  const login = await claim(e, id);
  // Joining is how someone who opted out comes back.
  await e.DB.prepare("DELETE FROM optouts WHERE gid=?").bind(id).run();
  await e.DB.prepare(
    "INSERT INTO developers(login,gid,source,attempted) VALUES(?,?,'joined',unixepoch()) ON CONFLICT(login) DO UPDATE SET gid=excluded.gid,source='joined',attempted=excluded.attempted",
  )
    .bind(login, id)
    .run();
  // If this fails, the regular count picks them up within hours.
  const counted = countOne(e, login, id).catch(console.error);
  try {
    await refresh(e, id);
    return "1&as=" + login;
  } catch {
    return "pending&as=" + login;
  } finally {
    await counted;
  }
}
const purge = async (e: Env, ctx: ExecutionContext) => {
  await expire(e);
  await ctx.cache?.purge({
    pathPrefixes: ["/api/board", "/api/weeks", "/api/records", "/api/projects", "/api/person", "/api/llms.txt"],
  });
};
// Removes whoever opened the issue. GitHub vouches for the author, so nobody can remove someone else,
// and a closed issue cannot be replayed after they come back.
async function optOut(e: Env, ctx: ExecutionContext, issue: string) {
  const res = await fetch(
    `https://api.github.com/repos/${REPO}/issues/${issue}`,
    {
      headers: {
        "User-Agent": "TopDevs",
        Authorization: "Bearer " + e.GITHUB_TOKEN,
      },
    },
  );
  const found: any = res.ok && (await res.json());
  if (
    !found?.user?.id ||
    found.pull_request ||
    found.state !== "open" ||
    !/^\s*opt[ -]?out\s*$/i.test(found.title)
  )
    return false;
  const id = String(found.user.id);
  const [, removed] = await e.DB.batch([
    e.DB.prepare("INSERT OR IGNORE INTO optouts(gid) VALUES(?)").bind(id),
    e.DB.prepare(
      "DELETE FROM developers WHERE gid=? OR (gid IS NULL AND login=?)",
    ).bind(id, found.user.login),
    e.DB.prepare("DELETE FROM weekly WHERE gid=?").bind(id),
    // Their account and sessions go with it.
    e.DB.prepare(
      "DELETE FROM user WHERE id IN (SELECT userId FROM account WHERE providerId='github' AND accountId=?)",
    ).bind(id),
  ]);
  // Asking again while the issue is open must not rebuild every list again.
  if (removed.meta.changes) await purge(e, ctx);
  return true;
}
export default {
  async fetch(req: Request, e: Env, ctx: ExecutionContext) {
    const { pathname: path, searchParams } = new URL(req.url);
    const ready = !!(
      e.BETTER_AUTH_SECRET &&
      e.BETTER_AUTH_URL &&
      e.GITHUB_CLIENT_ID &&
      e.GITHUB_CLIENT_SECRET &&
      e.GITHUB_TOKEN
    );
    const list = Object.hasOwn(LISTS, path) && LISTS[path];
    if (list) {
      const copy = await saved(e, path, list.ttl, () => list.build(e, ready));
      if (!copy) return json({ error: "Still loading, try again" }, 503);
      const response = open(
        list.parts ? join(copy.parts) : copy.parts.join(""),
        copy.left || 5,
        Math.min(copy.left, 300, list.fresh),
      );
      if (path.endsWith(".txt"))
        response.headers.set("Content-Type", "text/plain; charset=utf-8");
      return response;
    }
    if (path === "/api/opt-out" && req.method === "POST") {
      const key = "out" + (req.headers.get("cf-connecting-ip") || "local");
      if (!(await e.JOIN_LIMIT.limit({ key })).success) return json({}, 429);
      const issue = searchParams.get("issue") || "";
      if (!/^\d{1,9}$/.test(issue) || !(await optOut(e, ctx, issue)))
        return json({ error: "Not an open opt-out issue" }, 400);
      return json({ removed: true });
    }
    if (path.startsWith("/api/person/")) {
      const found = new URL(req.url).search
        ? null
        : await person(e, path.slice(12));
      if (!found) return json({}, 404);
      return found.calendar
        ? open(JSON.stringify(found), 21600, 3600)
        : open('{"error":"GitHub data unavailable"}', 60, 0, 502);
    }
    if (!ready) return json({ error: "Sign-in is not configured" }, 503);
    const a = auth(e);
    if (path.startsWith("/api/auth/")) {
      const res = await a.handler(req);
      const response = new Response(res.body, res);
      // Workers Cache stores responses that have no Cache-Control.
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    const self = new URL(e.BETTER_AUTH_URL).origin;
    const redirect = (url: string, from?: Headers) => {
      const headers = new Headers({ Location: url, "Cache-Control": "no-store" });
      for (const c of from?.getSetCookie() || [])
        headers.append("Set-Cookie", c);
      return new Response(null, { status: 303, headers });
    };
    if (path === "/api/join" && req.method === "POST") {
      const origin = req.headers.get("origin");
      if (origin !== SITE && origin !== self) return json({}, 403);
      const key = req.headers.get("cf-connecting-ip") || "local";
      if (!(await e.JOIN_LIMIT.limit({ key })).success)
        return redirect(origin + "/?error=busy");
      const { headers, response } = await a.api.signInSocial({
        headers: req.headers,
        returnHeaders: true,
        body: {
          provider: "github",
          callbackURL: self + "/api/joined" + (origin === SITE ? "?site=1" : ""),
          errorCallbackURL: origin + "/?error=login",
        },
      });
      return redirect(response.url!, headers);
    }
    if (path === "/api/joined" && req.method === "GET") {
      const home = searchParams.has("site") ? SITE : self;
      const s = await a.api.getSession({ headers: req.headers });
      if (!s) return redirect(home + "/?error=login");
      let result = "/?error=join";
      try {
        result = "/?joined=" + (await enroll(e, s.user.id));
      } catch (error) {
        console.error(error);
      }
      // The session exists only to enroll, so end it here.
      const { headers } = await a.api.signOut({
        headers: req.headers,
        returnHeaders: true,
      });
      return redirect(home + result, headers);
    }
    return json({}, 404);
  },
  async scheduled(event: ScheduledController, e: Env) {
    if (!e.GITHUB_TOKEN) return;
    // Its own trigger, so it gets its own CPU allowance.
    if (event.cron === WEEK_CRON) {
      await countWeek(e);
      return countWeek(e);
    }
    // Every other trigger refreshes profiles. Claiming people in one statement keeps two triggers off the same person.
    // shortcut: 2 per trigger, as 3 with lifetime totals and streaks exceeded the free plan's 10 ms CPU, raise on a paid plan.
    const { results } = await e.DB.prepare(
      "UPDATE developers SET attempted=unixepoch() WHERE gid IN (SELECT gid FROM developers WHERE gid IS NOT NULL AND attempted < unixepoch()-86400 ORDER BY attempted,rowid LIMIT 2) RETURNING gid",
    ).all<{ gid: string }>();
    await Promise.allSettled(results.map((row) => refresh(e, row.gid)));
  },
};
