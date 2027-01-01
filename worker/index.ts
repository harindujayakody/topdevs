import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import query from "./query";
import ignored from "../data/ignored_repos.json";

interface Env {
  DB: D1Database;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  GITHUB_TOKEN: string;
}
type Entry = {
  source: string;
  login: string;
  gid: string | null;
  profile: string | null;
  updated: string;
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
    account: { accountLinking: { enabled: false } },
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
async function refresh(e: Env, login: string, id: string | null) {
  await e.DB.prepare(
    "UPDATE developers SET attempted=unixepoch() WHERE login=?",
  )
    .bind(login)
    .run();
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + e.GITHUB_TOKEN,
      "User-Agent": "TopDevs",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { login } }),
  });
  const result: any = await res.json();
  const u = result.data?.user;
  if (
    result.errors ||
    !u ||
    !u.databaseId ||
    (id && String(u.databaseId) !== id)
  )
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
  const p = {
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
    "UPDATE developers SET profile=?,updated=?,gid=? WHERE login=? AND (gid IS NULL OR gid=?)",
  )
    .bind(
      JSON.stringify(p),
      new Date().toISOString(),
      String(u.databaseId),
      login,
      String(u.databaseId),
    )
    .run();
}
async function enroll(e: Env, userId: string) {
  const id = await e.DB.prepare(
    "SELECT accountId FROM account WHERE userId=? AND providerId='github'",
  )
    .bind(userId)
    .first<string>("accountId");
  if (!id || !/^\d+$/.test(id))
    return json({ error: "Missing GitHub identity" }, 403);
  const res = await fetch("https://api.github.com/user/" + id, {
    headers: {
      "User-Agent": "TopDevs",
      Authorization: "Bearer " + e.GITHUB_TOKEN,
    },
  });
  const info: any = await res.json();
  if (!res.ok || String(info.id) !== id)
    return json({ error: "Identity lookup failed" }, 502);
  const login = info.login;
  await e.DB.batch([
    e.DB.prepare("UPDATE developers SET login=? WHERE gid=?").bind(login, id),
    e.DB.prepare(
      "INSERT INTO developers(login,gid) VALUES(?,?) ON CONFLICT(login) DO UPDATE SET gid=excluded.gid WHERE developers.gid IS NULL",
    ).bind(login, id),
  ]);
  if (
    (await e.DB.prepare("SELECT gid FROM developers WHERE login=?")
      .bind(login)
      .first("gid")) !== id
  )
    return json({ error: "Handle conflict" }, 409);
  await e.DB.prepare("UPDATE developers SET source='joined' WHERE gid=?")
    .bind(id)
    .run();
  try {
    await refresh(e, login, id);
  } catch {
    return json({ login, pending: true });
  }
  return json({ login });
}
export default {
  async fetch(req: Request, e: Env) {
    const path = new URL(req.url).pathname;
    const ready = !!(
      e.BETTER_AUTH_SECRET &&
      e.BETTER_AUTH_URL &&
      e.GITHUB_CLIENT_ID &&
      e.GITHUB_CLIENT_SECRET &&
      e.GITHUB_TOKEN
    );
    if (path === "/api/board") {
      const { results } = await e.DB.prepare(
        "SELECT login,profile,updated,source FROM developers ORDER BY rowid",
      ).all<Entry>();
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
      response.headers.set(
        "Access-Control-Allow-Origin",
        "https://topdevs.web.app",
      );
      return response;
    }
    if (!ready) return json({ error: "Sign-in is not configured" }, 503);
    const a = auth(e);
    if (path.startsWith("/api/auth/")) return a.handler(req);
    if (
      path === "/api/enroll" &&
      req.method === "POST" &&
      req.headers.get("origin") === new URL(e.BETTER_AUTH_URL).origin
    ) {
      const s = await a.api.getSession({ headers: req.headers });
      return s ? enroll(e, s.user.id) : json({}, 401);
    }
    return json({}, 404);
  },
  async scheduled(_: ScheduledController, e: Env) {
    if (!e.GITHUB_TOKEN) return;
    const { results } = await e.DB.prepare(
      "SELECT login,gid FROM developers WHERE gid IS NOT NULL AND attempted < unixepoch()-86400 ORDER BY attempted,rowid LIMIT 2",
    ).all<Entry>();
    await Promise.allSettled(results.map((row) => refresh(e, row.login, row.gid)));
  },
};
