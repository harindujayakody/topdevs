import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { getPlatformProxy } from "wrangler";

const SITE = "https://topdevs.web.app";
const SELF = "https://worker.test";
fs.mkdirSync(".wrangler", { recursive: true });
buildSync({
  entryPoints: { "worker.test": "worker/index.ts", "weeks.test": "worker/weeks.ts", "points.test": "app/points.ts", "lists.test": "worker/lists.ts" },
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
const { score, streaks, streakPoints, weekFrom } = await import("../.wrangler/points.test.mjs");
const lists = await import("../.wrangler/lists.test.mjs");
const proxy = await getPlatformProxy({ persist: false });
const { DB } = proxy.env;
let allowed = true;
const env = {
  DB,
  ASSETS: { fetch: async () => new Response(fs.readFileSync("public/llms.txt")) },
  JOIN_LIMIT: { limit: async () => ({ success: allowed }) },
  BETTER_AUTH_URL: SELF,
  BETTER_AUTH_SECRET: "local-test-only-".repeat(3),
  GITHUB_CLIENT_ID: "test",
  GITHUB_CLIENT_SECRET: "test",
  GITHUB_TOKEN: "test",
};
let purges = 0;
const ctx = { cache: { purge: async () => void purges++ } };
const hit = (path, init) =>
  worker.fetch(new Request(SELF + path, init), env, ctx);
// Lists are saved for a while, so start each call without a copy.
const call = async (path, init) => {
  await DB.prepare("DELETE FROM saved").run();
  return hit(path, init);
};

const project = (name, stargazerCount) => ({ name, stargazerCount, description: null, primaryLanguage: { name: "Go" } });
const starred = { renamed: [project("big", 50), project("small", 10), project("tiny", 9)], moved: [project("middle", 30)] };
const handles = { 1: "renamed", 2: "moved", 3: "joiner" };
const tickets = {};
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
  const issue = url.match(/\/repos\/harindujayakody\/topdevs\/issues\/(\d+)$/)?.[1];
  if (issue)
    return tickets[issue] ? Response.json(tickets[issue]) : Response.json({}, { status: 404 });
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
    if (query.includes("totalContributions"))
      return Response.json({
        data: {
          user: {
            contributionsCollection: {
              contributionCalendar: { totalContributions: 7, weeks: [] },
            },
            repositories: { nodes: starred.renamed },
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
    // Dormant means 60 days without activity.
    assert.equal(Math.round((Date.now() - Date.parse(from)) / 864e5), 60);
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
          repositories: { ...total, nodes: starred[login] || [] },
          contributionsCollection: {
            totalCommitContributions: 1,
            // Newest day last: two days in a row, then nothing yet today.
            contributionCalendar: {
              weeks: [
                { contributionDays: [3, 1, 2, 0].map((contributionCount) => ({ contributionCount })) },
                { contributionDays: [5, 1, 0].map((contributionCount) => ({ contributionCount })) },
              ],
            },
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
// Weekly work by numeric ID: commits, pull requests, issues, code reviews.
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
    const [commits = 0, prs = 0, issues = 0, reviews = 0, days = []] = work[id] || [];
    data[key] = id
      ? {
          databaseId: Number(id),
          contributionsCollection: {
            totalCommitContributions: commits,
            totalPullRequestContributions: prs,
            totalIssueContributions: issues,
            totalPullRequestReviewContributions: reviews,
            contributionCalendar: {
              weeks: [{ contributionDays: days.map((contributionCount) => ({ contributionCount })) }],
            },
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
  for (const f of ["0001_schema", "0003_source", "0006_clear_tokens", "0008_weeks", "0009_streaks", "0010_fresh_start", "0011_reviews", "0012_streak_points", "0013_projects", "0014_opt_out", "0015_saved_lists", "0016_daily_changes"])
    for (const sql of fs
      .readFileSync(`migrations/${f}.sql`, "utf8")
      .split(/;\s*$/m)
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
    "public, max-age=1200",
  );
  assert.match(board.headers.get("cache-control"), /^public, max-age=60/);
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

  // Triggers that fire together never refresh the same person twice.
  await DB.prepare(
    "INSERT INTO developers(login,gid,attempted) VALUES('a','11',1),('b','12',1),('c','13',1),('d','14',1)",
  ).run();
  const online = globalThis.fetch;
  const fetched = [];
  globalThis.fetch = async (url) => {
    fetched.push(String(url).split("/").pop());
    throw Error("offline");
  };
  await Promise.all([worker.scheduled({ cron: "* * * * *" }, env), worker.scheduled({ cron: "0-59 * * * *" }, env)]);
  globalThis.fetch = online;
  assert.deepEqual(fetched.sort(), ["11", "12", "13", "14"]);
  await DB.prepare("DELETE FROM developers WHERE gid IN ('11','12','13','14')").run();

  // Dormant people are served separately from the front page.
  const listed = async (path) =>
    (await (await call(path)).json()).people.map((p) => p.login);
  assert.deepEqual(await listed("/api/board"), ["renamed", "gone"]);
  assert.deepEqual(await listed("/api/board/dormant"), ["moved"]);

  // Two finished years at 10 commits each, counted once.
  board = await (await call("/api/board")).json();
  // The past year earns nothing: only the weekly races do.
  assert.deepEqual([board.people[0].points, board.people[0].rank], [0, 0]);
  assert.deepEqual([board.ranked, board.total, board.pending], [0, 2, 1]);
  const records = (await (await call("/api/records")).json()).people;
  assert.deepEqual(
    records.map((p) => [p.login, p.dormant, p.commits, p.prs, p.best, p.current]),
    [["renamed", false, 24, 30, 3, 2], ["moved", true, 24, 30, 3, 2]],
  );

  // One person can hold several places, and projects under 10 stars are left out.
  const owned = (await (await call("/api/projects")).json()).people;
  assert.deepEqual(
    owned.map((p) => [p.login, p.repo, p.stars, p.language]),
    [["renamed", "big", 50, "Go"], ["moved", "middle", 30, "Go"], ["renamed", "small", 10, "Go"]],
  );

  // Joining adopts an unclaimed row, returns to the site it began on and never stores tokens.
  await DB.prepare("INSERT INTO developers(login) VALUES('joiner')").run();
  work = { 3: [2, 1, 0] };
  assert.equal(await signIn(SITE), SITE + "/?joined=1&as=joiner");
  // Their points count at once, and a failed count does not stop them joining.
  const scored = () => DB.prepare("SELECT gid,points FROM weekly").all();
  // Work from before joining is not today's.
  assert.equal(await DB.prepare("SELECT points-start n FROM weekly").first("n"), 0);
  const recent = async (days) =>
    JSON.parse(await lists.members(env, Date.now() + days * 864e5)).people.map((p) => [p.login, p.joined > 0]);
  assert.deepEqual(await recent(0), [["joiner", true]]);
  assert.deepEqual(await recent(31), []);
  assert.deepEqual((await scored()).results, [{ gid: "3", points: 11 }]);
  broken = true;
  const shown = console.error;
  console.error = () => {};
  assert.equal(await signIn(SELF), SELF + "/?joined=1&as=joiner");
  console.error = shown;
  broken = false;
  assert.deepEqual((await scored()).results, [{ gid: "3", points: 11 }]);
  await DB.prepare("DELETE FROM weekly").run();
  work = {};
  asked = [];
  // Joining doesn't rebuild the lists, or a busy day would use up the database's allowance.
  assert.equal(purges, 0);

  // Weeks turn over at midnight on Monday in Sri Lanka.
  const turn = Date.parse("2027-01-11T00:00:00+05:30");
  assert.equal(weekStart(turn - 1), "2027-01-04");
  assert.equal(weekStart(turn), "2027-01-11");
  assert.equal(weekFrom("2026-12-28"), "2026-12-31");
  assert.equal(weekFrom("2027-01-04"), "2027-01-04");

  // Nothing before the first race is counted or kept.
  await countWeek(env, Date.parse("2027-01-02T00:00:00Z"));
  assert.equal(asked[0], "2026-12-31T00:00:00+05:30");
  assert.deepEqual((await DB.prepare("SELECT week FROM weeks").all()).results, [{ week: "live" }]);
  asked = [];
  await DB.prepare("UPDATE weeks SET after=0 WHERE week='live'").run();

  // Close one week: caps apply, and a handle that changed is still counted.
  await DB.prepare(
    "UPDATE weeks SET winners='[]' WHERE week<>'live'",
  ).run();
  await DB.prepare("UPDATE developers SET profile=json_set(profile,'$.dormant',json('false'))").run();
  work = { 1: [5000, 0, 0, 0, [1, 1, 0, 9]], 2: [10, 200, 1, 60], 3: [0, 0, 0] };
  handles[2] = "moved-again";
  assert.deepEqual((await weeks(env, turn)).past.length, 0);
  await DB.prepare("INSERT INTO weeks(week,winners) VALUES('2026-12-28','[]')").run();
  // The finished week waits until GitHub's own Sunday is over.
  const closed = turn + 5.5 * 3_600_000;
  const waiting = async () =>
    (await DB.prepare("SELECT count(*) n FROM weeks WHERE week='2027-01-04'").first("n"));
  await countWeek(env, closed - 1);
  assert.equal(await waiting(), 0);
  assert.equal(asked[0], "2027-01-11T00:00:00+05:30");
  await DB.prepare("DELETE FROM weekly").run();
  await DB.prepare("UPDATE weeks SET after=0 WHERE week='live'").run();
  asked = [];
  await countWeek(env, closed);
  assert.equal(asked[0], "2027-01-04T00:00:00+05:30");
  await countWeek(env, closed);
  let result = await weeks(env, closed);
  const winners = [
    { week: "2027-01-04", people: [["renamed", 670], ["moved-again", 448]] },
  ];
  const short = (r) =>
    r.past.map((w) => ({
      week: w.week,
      people: w.people.map((p) => [p.login, p.points]),
    }));
  assert.deepEqual(short(result), winners);
  // The ranking is this week's race: limits apply, and a move compares with last week's final place.
  await DB.prepare(
    "INSERT INTO weekly(week,gid,commits,prs,issues,reviews,points,day,start) VALUES('2026-12-28','3',50,0,0,0,150,NULL,0),('2027-01-11','3',250,1,0,2,611,'2027-01-11',600),('2027-01-11','2',1,0,0,0,3,'2027-01-10',0)",
  ).run();
  board = JSON.parse(await lists.board(env, true, turn));
  assert.deepEqual(
    board.people.map((p) => [p.login, p.points, p.rank, p.was, p.gained, p.race, p.verified]),
    [
      ["joiner", 611, 1, null, 11, [611, 0], 1],
      ["moved-again", 3, 2, 2, 0, [3, 448], 0],
      ["renamed", 0, 0, null, 0, [0, 670], 0],
      ["gone", 0, 0, null, 0, [0, 0], 0],
    ],
  );
  assert.deepEqual([board.people[0].commits, board.people[0].counted], [250, [200, 1, 0, 2, 0]]);

  // llms.txt lists the running week and the winners after the fixed text.
  const text = await lists.llms(env, turn);
  assert.match(text, /^# TopDevs/);
  assert.match(text, /this week[^]*1\. \[joiner\]\(https:\/\/github.com\/joiner\): 611 points[^]*Winners, week of 2027-01-04[^]*1\. \[renamed\]/);
  await DB.prepare("DELETE FROM weekly WHERE gid='3' OR week='2027-01-11'").run();

  // Points gained today start from the total when the day began.
  const gained = async () => DB.prepare("SELECT points,start,day FROM weekly WHERE gid='3'").first();
  const count = async (now) => {
    await DB.prepare("UPDATE weeks SET after=0 WHERE week='live'").run();
    await countWeek(env, now);
  };
  await DB.prepare("UPDATE weeks SET winners='[]' WHERE week='2026-12-28'").run();
  work[3] = [10, 0, 0];
  await count(closed + 1000);
  assert.deepEqual(await gained(), { points: 30, start: 0, day: "2027-01-11" });
  work[3] = [20, 0, 0];
  await count(closed + 864e5);
  work[3] = [30, 0, 0];
  await count(closed + 864e5 + 1000);
  assert.deepEqual(await gained(), { points: 90, start: 30, day: "2027-01-12" });
  // The same for each kind of work, and nothing once the day is over.
  const grown = async (now) =>
    JSON.parse(await lists.board(env, true, now)).people.find((p) => p.login === "joiner").today;
  assert.deepEqual(await grown(closed + 864e5 + 1000), [20, 0, 0, 0]);
  assert.equal(await grown(closed + 2 * 864e5), null);
  await DB.prepare("DELETE FROM weekly WHERE week='2027-01-11'").run();
  await DB.prepare("UPDATE weeks SET after=0 WHERE week='live'").run();

  // Days in a row earn 5 more each time, a gap starts again, and nothing counts before 4 January.
  assert.equal(streakPoints("2027-01-04", [1, 2, 3, 4, 5, 6, 7]), 140);
  assert.equal(streakPoints("2027-01-04", [1, 1, 0, 1]), 20);
  assert.equal(streakPoints("2026-12-28", [1, 1, 1, 1]), 0);

  // At a limit, 9 and 10 past it, limits added together, the most a bonus can be, and the old rules before 4 January.
  const points = (week, commits, prs = 0, issues = 0, reviews = 0) =>
    Object.values(score(week, { commits, prs, issues, reviews, streak: 0 }));
  const next = "2027-01-04";
  assert.deepEqual(points(next, 200, 50, 50, 50), [1100, 0]);
  assert.deepEqual(points(next, 209), [600, 0]);
  assert.deepEqual(points(next, 210), [601, 1]);
  assert.deepEqual(points(next, 204, 53, 53), [951, 1]);
  assert.deepEqual(points(next, 700), [650, 50]);
  assert.deepEqual(points(next, 9000, 900, 900, 900), [1150, 50]);
  assert.deepEqual(points("2026-12-28", 700, 0, 56), [712, 0]);

  // Streaks: broken, still running today, and not yet counted today.
  assert.deepEqual(streaks([1, 1, 1, 0, 1]), { best: 3, current: 1 });
  assert.deepEqual(streaks([1, 1, 0]), { best: 2, current: 2 });
  assert.deepEqual(streaks([1, 0, 0]), { best: 1, current: 0 });
  assert.equal(streaks(Array(371).fill(1)).best, 365);
  assert.deepEqual(streaks([]), { best: 0, current: 0 });

  // Running again counts the new week and leaves the winners alone.
  work = { 3: [1, 0, 0] };
  asked = [];
  for (let i = 0; i < 4; i++) await countWeek(env, turn + 1000);
  assert.equal(asked.every((from) => from === "2027-01-11T00:00:00+05:30"), true);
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

  const person = await (await call("/api/person/joiner")).json();
  assert.deepEqual([person.calendar.totalContributions, person.prs], [7, 30]);
  assert.deepEqual(person.repos.map((r) => r.repo), ["big", "small", "tiny"]);
  for (const path of ["JOINER", "nobody", "joiner?x=1"])
    assert.equal((await call("/api/person/" + path)).status, 404);
  assert.equal((await rows())[3], "joiner");
  assert.deepEqual(
    (await DB.prepare("SELECT accessToken,refreshToken,idToken FROM account").all())
      .results,
    [{ accessToken: null, refreshToken: null, idToken: null }],
  );
  // Opting out removes only the issue's author, for good, until they join again.
  const leave = async (issue) => (await call("/api/opt-out?issue=" + issue, { method: "POST" })).status;
  const ticket = { title: "Opt out", state: "open", user: { id: 3, login: "joiner" } };
  Object.assign(tickets, { 1: { ...ticket, state: "closed" }, 2: { ...ticket, title: "Opt out is broken" }, 3: { ...ticket, pull_request: {} }, 4: ticket });
  for (const issue of ["1", "2", "3", "99", "4/../5", ""]) assert.equal(await leave(issue), 400);
  assert.equal((await call("/api/opt-out?issue=4")).status, 404);
  assert.equal((await rows())[3], "joiner");
  assert.equal(await leave("4"), 200);
  const kept = async () =>
    DB.prepare("SELECT (SELECT count(*) FROM developers WHERE gid='3') listed,(SELECT count(*) FROM weekly WHERE gid='3') weeks,(SELECT count(*) FROM user) users,(SELECT count(*) FROM account) accounts,(SELECT count(*) FROM developers) others").first();
  assert.deepEqual(await kept(), { listed: 0, weeks: 0, users: 0, accounts: 0, others: 3 });
  await DB.prepare("INSERT OR IGNORE INTO developers(login,gid) VALUES('joiner','3')").run();
  assert.equal((await kept()).listed, 0);
  assert.equal(await signIn(SITE), SITE + "/?joined=1&as=joiner");
  assert.equal((await kept()).listed, 1);

  // However many people ask, and whatever they add to the address, a list is built once.
  await DB.prepare("DELETE FROM saved").run();
  const real = DB.batch.bind(DB);
  let builds = 0;
  const counting = new Proxy(DB, {
    get: (db, key) => key === "batch" ? (all) => (builds++, real(all)) : typeof db[key] === "function" ? db[key].bind(db) : db[key],
  });
  env.DB = counting;
  const first = await (await hit("/api/board/all")).text();
  assert.equal(JSON.parse(first).people.length > 1, true);
  for (const extra of ["", "?a=1", "?b=2"])
    assert.equal(await (await hit("/api/board/all" + extra)).text(), first);
  assert.equal(builds, 1);
  // While one request rebuilds, the others get the last copy and may not keep it.
  const age = (sql) => DB.prepare(sql).run();
  await age("UPDATE saved SET at=0");
  const answers = await Promise.all([1, 2, 3].map(() => hit("/api/board/all")));
  assert.deepEqual(answers.map((r) => r.status), [200, 200, 200]);
  assert.equal(builds, 2);
  // A failed build keeps the last copy and waits a minute before trying again.
  await age("UPDATE saved SET at=0");
  const quiet = console.error;
  console.error = () => {};
  env.DB = new Proxy(DB, {
    get: (db, key) => key === "batch" ? () => (builds++, Promise.reject(Error("down"))) : typeof db[key] === "function" ? db[key].bind(db) : db[key],
  });
  for (let i = 0; i < 2; i++) {
    const stale = await hit("/api/board/all");
    assert.equal(stale.headers.get("cache-control"), "no-store");
    assert.equal(await stale.text(), first);
  }
  console.error = quiet;
  env.DB = DB;
  assert.equal(builds, 3);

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
