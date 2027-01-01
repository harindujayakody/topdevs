import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import query from "./query";
import ignored from "../data/ignored_repos.json";

interface Env {
  DB: D1Database;
  JOIN_LIMIT: RateLimit;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  GITHUB_TOKEN: string;
}
type Entry = {
  source: string;
  login: string;
  profile: string | null;
  updated: string;
};
const SITE = "https://topdevs.web.app";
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
const DAY = 86400;
const placeholder = "~";
// GitHub handles can change hands, so look up the current one by numeric ID.
async function claim(e: Env, id: string): Promise<string> {
  const res = await fetch("https://api.github.com/user/" + id, {
    headers: {
      "User-Agent": "TopDevs",
      Authorization: "Bearer " + e.GITHUB_TOKEN,
    },
  });
  const info: any = await res.json();
  if (!res.ok || String(info.id) !== id) throw Error("Identity lookup failed");
  const { login } = info;
  await e.DB.batch([
    e.DB.prepare(
      "DELETE FROM developers WHERE login=? AND gid IS NULL AND EXISTS(SELECT 1 FROM developers WHERE gid=?)",
    ).bind(login, id),
    // The previous holder was renamed too: hide them until their own refresh, next in the queue.
    e.DB.prepare(
      "UPDATE developers SET login=?||gid,attempted=0 WHERE login=? AND gid<>?",
    ).bind(placeholder, login, id),
    e.DB.prepare("UPDATE developers SET login=? WHERE gid=?").bind(login, id),
  ]);
  return login;
}
async function refresh(e: Env, id: string) {
  await e.DB.prepare(
    "UPDATE developers SET attempted=unixepoch() WHERE gid=?",
  )
    .bind(id)
    .run();
  const login = await claim(e, id);
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + e.GITHUB_TOKEN,
      "User-Agent": "TopDevs",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { login, from: new Date(Date.now() - 90 * DAY * 1000) } }),
  });
  const result: any = await res.json();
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
  const dormant = !u.recent.hasAnyContributions;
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
    total_stars: stars,
    top_languages: Object.keys(langs)
      .sort((a, b) => langs[b] - langs[a])
      .slice(0, 3),
  };
  await e.DB.prepare(
    "UPDATE developers SET profile=?,updated=?,attempted=attempted+? WHERE gid=?",
  )
    .bind(
      JSON.stringify(p),
      new Date().toISOString(),
      // Dormant accounts are due again in a week instead of a day.
      dormant ? 6 * DAY : 0,
      id,
    )
    .run();
}
async function enroll(e: Env, userId: string) {
  const id = await e.DB.prepare(
    "SELECT accountId FROM account WHERE userId=? AND providerId='github'",
  )
    .bind(userId)
    .first<string>("accountId");
  if (!id || !/^\d+$/.test(id)) throw Error("Missing GitHub identity");
  const login = await claim(e, id);
  await e.DB.prepare(
    "INSERT INTO developers(login,gid,source) VALUES(?,?,'joined') ON CONFLICT(login) DO UPDATE SET gid=excluded.gid,source='joined'",
  )
    .bind(login, id)
    .run();
  try {
    await refresh(e, id);
    return "1";
  } catch {
    return "pending";
  }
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
    if (path === "/api/board") {
      const { results } = await e.DB.prepare(
        "SELECT login,profile,updated,source FROM developers WHERE login NOT LIKE ?||'%' ORDER BY rowid",
      )
        .bind(placeholder)
        .all<Entry>();
      const people = results.map((r) => {
        return {
          ...(r.profile ? JSON.parse(r.profile) : { login: r.login }),
          source: r.source,
        };
      });
      const response = json({
        ready,
        people,
        updated: results
          .map((r) => r.updated)
          .sort()
          .pop(),
      });
      response.headers.set("Access-Control-Allow-Origin", SITE);
      // Cached at the edge only, so a purge after joining reaches every browser.
      response.headers.set(
        "Cloudflare-CDN-Cache-Control",
        "public, max-age=300",
      );
      return response;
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
        await ctx.cache?.purge({ pathPrefixes: ["/api/board"] });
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
  async scheduled(_: ScheduledController, e: Env) {
    if (!e.GITHUB_TOKEN) return;
    // shortcut: 5 a minute, as 8 exceeded the free plan's 10 ms CPU, raise on a paid plan.
    const { results } = await e.DB.prepare(
      "SELECT gid FROM developers WHERE gid IS NOT NULL AND attempted < unixepoch()-86400 ORDER BY attempted,rowid LIMIT 5",
    ).all<{ gid: string }>();
    await Promise.allSettled(results.map((row) => refresh(e, row.gid)));
  },
};
