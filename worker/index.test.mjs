import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { getPlatformProxy } from "wrangler";

const SITE = "https://topdevs.web.app";
const SELF = "https://worker.test";
fs.mkdirSync(".wrangler", { recursive: true });
buildSync({
  entryPoints: ["worker/index.ts"],
  outfile: ".wrangler/worker.test.mjs",
  bundle: true,
  format: "esm",
  platform: "node",
  banner: {
    js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);",
  },
});
const { default: worker } = await import("../.wrangler/worker.test.mjs");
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
    const { login } = JSON.parse(body).variables;
    const databaseId = Object.keys(handles).find((k) => handles[k] === login);
    const total = { totalCount: 1 };
    return Response.json({
      data: {
        user: databaseId && {
          databaseId: Number(databaseId),
          login,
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
  for (const f of ["0001_schema", "0003_source", "0006_clear_tokens"])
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

  // Joining adopts an unclaimed row, returns to the site it began on and never stores tokens.
  await DB.prepare("INSERT INTO developers(login) VALUES('joiner')").run();
  assert.equal(await signIn(SITE), SITE + "/?joined=1");
  assert.equal(await signIn(SELF), SELF + "/?joined=1");
  assert.equal(purges, 2);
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
