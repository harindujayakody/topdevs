import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import query from "./query";
import { claim, github, placeholder, type Env } from "./github";
import { countWeek, weeks } from "./weeks";
import ignored from "../data/ignored_repos.json";

const WEEK_CRON = "*/1 * * * *";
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
// Cached at the edge only, so a purge after joining reaches every browser.
function open(response: Response, age: number) {
  response.headers.set("Access-Control-Allow-Origin", SITE);
  response.headers.set(
    "Cloudflare-CDN-Cache-Control",
    "public, max-age=" + age,
  );
  return response;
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
  await e.DB.prepare(
    "UPDATE developers SET attempted=unixepoch() WHERE gid=?",
  )
    .bind(id)
    .run();
  const login = await claim(e, id);
  const result = await github(e, query, {
    login,
    from: new Date(Date.now() - 90 * DAY * 1000),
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
    commits_since_january: u.year.totalCommitContributions,
    total_prs: u.pullRequests.totalCount,
    total_issues: u.issues.totalCount,
    total_stars: stars,
    top_languages: Object.keys(langs)
      .sort((a, b) => langs[b] - langs[a])
      .slice(0, 3),
  };
  const counted = await e.DB.prepare(
    "UPDATE developers SET profile=?,updated=?,attempted=attempted+? WHERE gid=? RETURNING past_year",
  )
    .bind(
      JSON.stringify(p),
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
    // Dormant people are most of the data, so the front page loads without them.
    const dormant = path === "/api/board/dormant";
    if (path === "/api/board" || dormant) {
      const { results } = await e.DB.prepare(
        `SELECT login,profile,updated,source,was,past_commits FROM developers WHERE login NOT LIKE ?||'%' AND json_extract(profile,'$.dormant') IS ${dormant ? "" : "NOT"} 1 ORDER BY rowid`,
      )
        .bind(placeholder)
        .all<{
          login: string;
          profile: string | null;
          updated: string;
          source: string;
          was: number | null;
          past_commits: number | null;
        }>();
      let updated = "";
      // Profiles are stored as JSON, so join them as text: parsing thousands would exceed the CPU limit.
      const people = results.map((r) => {
        if (r.updated > updated) updated = r.updated;
        return `${(r.profile || JSON.stringify({ login: r.login })).slice(0, -1)},"source":"${r.source}","was":${r.was},"past_commits":${r.past_commits}}`;
      });
      return open(
        new Response(
          `{"ready":${ready},"updated":"${updated}","people":[${people}]}`,
          {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            },
          },
        ),
        300,
      );
    }
    if (path === "/api/weeks") return open(json(await weeks(e)), 300);
    if (path.startsWith("/api/calendar/")) {
      // One cacheable URL per listed person, so this cannot be used to spend the GitHub quota.
      const login = path.slice(14);
      const listed = await e.DB.prepare(
        "SELECT login FROM developers WHERE login=? AND gid IS NOT NULL",
      )
        .bind(login)
        .first<string>("login");
      if (listed !== login || new URL(req.url).search) return json({}, 404);
      const result = await github(
        e,
        "query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{firstDay contributionDays{contributionCount}}}}}}",
        { login },
      );
      const calendar =
        result.data?.user?.contributionsCollection.contributionCalendar;
      return calendar
        ? open(json(calendar), 21600)
        : open(json({ error: "GitHub data unavailable" }, 502), 60);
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
        await ctx.cache?.purge({ pathPrefixes: ["/api/board", "/api/weeks"] });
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
    // shortcut: 3 a minute, as 5 with lifetime totals exceeded the free plan's 10 ms CPU, raise on a paid plan.
    const { results } = await e.DB.prepare(
      "SELECT gid FROM developers WHERE gid IS NOT NULL AND attempted < unixepoch()-86400 ORDER BY attempted,rowid LIMIT 3",
    ).all<{ gid: string }>();
    await Promise.allSettled(results.map((row) => refresh(e, row.gid)));
  },
};
