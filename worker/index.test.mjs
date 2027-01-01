import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { getPlatformProxy } from "wrangler";

const SITE = "https://topdevs.web.app";
const SELF = "https://worker.test";
fs.mkdirSync(".wrangler", { recursive: true });
buildSync({
  entryPoints: { "worker.test": "worker/index.ts", "weeks.test": "worker/weeks.ts" },
  outdir: ".wrangler",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  format: "esm",
  platform: "node",
  banner: {
    js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);",
  },
});
const { default: worker } = await import("../.wrangler/worker.test.mjs");
const { countWeek, weeks, weekStart } = await import("../.wrangler/weeks.test.mjs");
const proxy = await getPlatformProxy({ persist: false });
const { DB } = proxy.env;
let allowed = true;
const env = {
  DB,
  JOIN_LIMIT: { limit: async () => ({ success: allowed }) },
  BETTER_AUTH_URL: SELF,
  BETTER_AUTH_SECRET: "local-test-only-".repeat(3),
  GITHUB_CLIENT_ID: "test",
  GITHUB_CLIENT_SECRET: "test",
  GITHUB_TOKEN: "test",
};
let purges = 0;
const ctx = { cache: { purge: async () => void purges++ } };
const call = (path, init) =>
  worker.fetch(new Request(SELF + path, init), env, ctx);

const handles = { 1: "renamed", 2: "moved", 3: "joiner" };
globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  const user = (id) => ({
    id: Number(id),
    login: handles[id],
    name: handles[id],
    email: handles[id] + "@example.test",
    avatar_url: "",
  });
  if (url.includes("/login/oauth/access_token"))
    return Response.json({
      access_token: "gh-secret",
      token_type: "bearer",
      scope: "user:email",
    });
  if (url.endsWith("/user/emails"))
    return Response.json([
      { email: "joiner@example.test", primary: true, verified: true },
    ]);
  if (url.endsWith("/user")) return Response.json(user(3));
  const id = url.match(/\/user\/(\d+)$/)?.[1];
  if (id)
    return handles[id]
      ? Response.json(user(id))
      : Response.json({}, { status: 404 });
  if (url.endsWith("/graphql")) {
    const body = init?.body ?? (await input.text());
    const { query, variables } = JSON.parse(body);
    const { login, from } = variables;
    if (query.includes("u0:user")) return weekAnswer(query, from);
    if (query.includes("contributionCalendar"))
      return Response.json({
        data: {
          user: {
            contributionsCollection: {
              contributionCalendar: { totalContributions: 7, weeks: [] },
            },
          },
        },
      });
    if (/y\d{4}:/.test(query))
      return Response.json({
        data: {
          user: Object.fromEntries(
            [...query.matchAll(/(y\d{4}):/g)].map(([, y]) => [
              y,
              { totalCommitContributions: 10 },
            ]),
          ),
        },
      });
    const databaseId = Object.keys(handles).find((k) => handles[k] === login);
    const total = { totalCount: 1 };
    return Response.json({
      data: {
        user: databaseId && {
          databaseId: Number(databaseId),
          login,
          createdAt: new Date().getUTCFullYear() - 2 + "-05-01T00:00:00Z",
          pullRequests: { totalCount: 30 },
          issues: { totalCount: 20 },
          year: { totalCommitContributions: 4 },
          recent: { hasAnyContributions: login !== "moved" },
          followers: total,
          repositories: { ...total, nodes: [] },
          contributionsCollection: {
            totalCommitContributions: 1,
            totalPullRequestContributions: 1,
            totalIssueContributions: 1,
            commitContributionsByRepository: [],
            pullRequestContributionsByRepository: [],
          },
        },
      },
    });
  }
  throw Error("Unexpected request: " + url);
};
// Weekly work by numeric ID: commits, pull requests, issues.
let work = {};
let asked = [];
let broken = false;
function weekAnswer(query, from) {
  asked.push(from);
  if (broken)
    return Response.json({ data: {}, errors: [{ type: "RESOURCE_LIMITS_EXCEEDED" }] });
  const data = {};
  const errors = [];
  for (const [, key, login] of query.matchAll(/(u\d+):user\(login:"([^"]+)"\)/g)) {
    const id = Object.keys(handles).find((k) => handles[k] === login);
    if (!id) errors.push({ type: "NOT_FOUND" });
    const [commits, prs, issues] = work[id] || [0, 0, 0];
    data[key] = id
      ? {
          databaseId: Number(id),
          contributionsCollection: {
            totalCommitContributions: commits,
            totalPullRequestContributions: prs,
            totalIssueContributions: issues,
          },
        }
      : null;
  }
  return Response.json({ data, errors: errors.length ? errors : undefined });
}
const rows = async () =>
  Object.fromEntries(
    (await DB.prepare("SELECT gid,login FROM developers").all()).results.map(
      (r) => [r.gid, r.login],
    ),
  );
async function signIn(origin) {
  const jar = new Map();
  const keep = (res) => {
    for (const c of res.headers.getSetCookie()) {
      const [, name, value] = c.match(/^([^=]+)=([^;]*)/);
      if (/max-age=0/i.test(c)) jar.delete(name);
      else jar.set(name, value);
    }
    assert.equal(res.headers.get("cache-control"), "no-store");
    return res.headers.get("location");
  };
  const cookie = () => [...jar].map(([k, v]) => k + "=" + v).join("; ");
  const github = new URL(
    keep(await call("/api/join", { method: "POST", headers: { origin } })),
  );
  assert.equal(github.origin, "https://github.com");
  const joined = new URL(
    keep(
      await call(
        "/api/auth/callback/github?code=x&state=" +
          encodeURIComponent(github.searchParams.get("state")),
        { headers: { cookie: cookie() } },
      ),
    ),
  );
  assert.equal(joined.pathname, "/api/joined");
  const home = keep(
    await call(joined.pathname + joined.search, {
      headers: { cookie: cookie() },
    }),
  );
  assert.equal(
    (await DB.prepare("SELECT count(*) n FROM session").first("n")),
    0,
  );
  return home;
}

try {
  for (const f of ["0001_schema", "0003_source", "0006_clear_tokens", "0008_weeks"])
    for (const sql of fs
      .readFileSync(`migrations/${f}.sql`, "utf8")
      .split(";")
      .filter((s) => s.trim()))
      await DB.prepare(sql).run();

  // 1 took the handle that 2 used to have; 4 no longer exists.
  await DB.prepare(
    "INSERT INTO developers(login,gid,attempted) VALUES('old','1',0),('renamed','2',unixepoch()),('gone','4',1)",
  ).run();
  await worker.scheduled({}, env);
  assert.deepEqual(await rows(), { 1: "renamed", 2: "~2", 4: "gone" });
  let board = await call("/api/board");
  assert.equal(
    board.headers.get("cloudflare-cdn-cache-control"),
    "public, max-age=300",
  );
  assert.equal(board.headers.get("cache-control"), "no-store");
  assert.deepEqual(
    (await board.json()).people.map((p) => p.login),
    ["renamed", "gone"],
  );
  await worker.scheduled({}, env);
  assert.deepEqual(await rows(), { 1: "renamed", 2: "moved", 4: "gone" });
  // No recent activity: dormant, and due again in a week instead of a day.
  assert.deepEqual(
    (
      await DB.prepare(
        "SELECT gid,json_extract(profile,'$.dormant') dormant,round((attempted-unixepoch())/86400.0) days FROM developers WHERE gid IN ('1','2') ORDER BY gid",
      ).all()
    ).results,
    [
      { gid: "1", dormant: 0, days: 0 },
      { gid: "2", dormant: 1, days: 6 },
    ],
  );

  // Dormant people are served separately from the front page.
  const listed = async (path) =>
    (await (await call(path)).json()).people.map((p) => p.login);
  assert.deepEqual(await listed("/api/board"), ["renamed", "gone"]);
  assert.deepEqual(await listed("/api/board/dormant"), ["moved"]);

  // Two finished years at 10 commits each, counted once.
  board = await (await call("/api/board")).json();
  assert.equal(board.people[0].past_commits, 20);
  assert.equal(board.people[0].total_prs, 30);
  assert.equal(board.people[0].was, null);

  // Joining adopts an unclaimed row, returns to the site it began on and never stores tokens.
  await DB.prepare("INSERT INTO developers(login) VALUES('joiner')").run();
  assert.equal(await signIn(SITE), SITE + "/?joined=1");
  assert.equal(await signIn(SELF), SELF + "/?joined=1");
  assert.equal(purges, 2);

  // Weeks turn over on Monday 05:30 in Sri Lanka, which is Monday 00:00 UTC.
  const turn = Date.parse("2027-01-11T05:30:00+05:30");
  assert.equal(weekStart(turn - 1), "2027-01-04");
  assert.equal(weekStart(turn), "2027-01-11");

  // Close one week: caps apply, and a handle that changed is still counted.
  await DB.prepare(
    "UPDATE weeks SET winners='[]' WHERE week<>'live'",
  ).run();
  await DB.prepare("UPDATE developers SET profile=json_set(profile,'$.dormant',json('false'))").run();
  work = { 1: [5000, 0, 0], 2: [10, 200, 1], 3: [0, 0, 0] };
  handles[2] = "moved-again";
  assert.deepEqual((await weeks(env, turn)).past.length, 0);
  await countWeek(env, turn);
  assert.equal(asked[0], "2027-01-04T00:00:00Z");
  await countWeek(env, turn);
  let result = await weeks(env, turn);
  const winners = [
    { week: "2027-01-04", people: [["renamed", 600], ["moved-again", 282]] },
  ];
  const short = (r) =>
    r.past.map((w) => ({
      week: w.week,
      people: w.people.map((p) => [p.login, p.points]),
    }));
  assert.deepEqual(short(result), winners);
  // Everyone's place was saved when the week turned over.
  board = await (await call("/api/board")).json();
  assert.deepEqual(
    board.people.filter((p) => p.was).map((p) => p.was).sort(),
    [1, 2, 3],
  );

  // Running again counts the new week and leaves the winners alone.
  work = { 3: [1, 0, 0] };
  asked = [];
  for (let i = 0; i < 4; i++) await countWeek(env, turn + 1000);
  assert.equal(asked.every((from) => from === "2027-01-11T00:00:00Z"), true);
  result = await weeks(env, turn + 1000);
  assert.deepEqual(short(result), winners);
  assert.deepEqual(
    result.people.map((p) => [p.login, p.points, p.was]),
    [["joiner", 3, null]],
  );

  // A batch GitHub keeps refusing shrinks, then is skipped instead of blocking the week.
  broken = true;
  const log = console.error;
  console.error = () => {};
  const after = async () =>
    DB.prepare("SELECT after,tries FROM weeks WHERE week='live'").first();
  await DB.prepare("UPDATE weeks SET after=0,tries=0 WHERE week='live'").run();
  for (let i = 0; i < 4; i++) await countWeek(env, turn + 2000);
  assert.deepEqual(await after(), { after: 0, tries: 4 });
  await countWeek(env, turn + 2000);
  assert.notEqual((await after()).after, 0);
  console.error = log;
  broken = false;

  assert.equal((await (await call("/api/calendar/joiner")).json()).totalContributions, 7);
  for (const path of ["JOINER", "nobody", "joiner?x=1"])
    assert.equal((await call("/api/calendar/" + path)).status, 404);
  assert.equal((await rows())[3], "joiner");
  assert.deepEqual(
    (await DB.prepare("SELECT accessToken,refreshToken,idToken FROM account").all())
      .results,
    [{ accessToken: null, refreshToken: null, idToken: null }],
  );
  const evil = { method: "POST", headers: { origin: "https://evil.test" } };
  assert.equal((await call("/api/join", evil)).status, 403);
  allowed = false;
  const busy = { method: "POST", headers: { origin: SITE } };
  assert.equal(
    (await call("/api/join", busy)).headers.get("location"),
    SITE + "/?error=busy",
  );
  assert.equal(
    (await call("/api/joined?site=1")).headers.get("location"),
    SITE + "/?error=login",
  );
  assert.equal(
    (await call("/api/auth/callback/github?code=x&state=bad")).headers
      .get("location")
      .startsWith(SITE + "/?error="),
    true,
  );
  console.log("Worker checks passed");
} finally {
  await proxy.dispose();
}
