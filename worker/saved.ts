import type { Env } from "./github";

// Rows of (part, body) for the saved table. SQLite can fill large lists itself, which costs the Worker no CPU.
export type Source = { sql: string; args?: unknown[] };
export const text = (body: string): Source => ({
  sql: "SELECT 1 part,? body",
  args: [body],
});

// A list is built at most once per `ttl` seconds, however many people ask and whatever they add to the address.
// Everyone else gets the last copy. Returns how many seconds it stays fresh: 0 while a newer one is on its way.
export async function saved(
  e: Env,
  path: string,
  ttl: number,
  build: () => Source | Promise<Source>,
) {
  const now = Date.now();
  const claimed = await e.DB.prepare(
    "INSERT INTO saved(path,part,at) VALUES(?1,0,?2) ON CONFLICT(path,part) DO UPDATE SET at=excluded.at WHERE at<=?2-?3 RETURNING at",
  )
    .bind(path, now, ttl * 1000)
    .first();
  if (claimed)
    try {
      const { sql, args = [] } = await build();
      // If someone joined or opted out meanwhile, the claim was reset and this copy is already wrong.
      const mine =
        "EXISTS(SELECT 1 FROM saved WHERE path=? AND part=0 AND at=?)";
      await e.DB.batch([
        e.DB.prepare(
          `DELETE FROM saved WHERE path=? AND part>0 AND ${mine}`,
        ).bind(path, path, now),
        e.DB.prepare(
          `INSERT INTO saved(path,part,at,body) SELECT ?,n.part,?,n.body FROM (${sql}) n WHERE ${mine}`,
        ).bind(path, now, ...args, path, now),
      ]);
    } catch (error) {
      console.error(error);
      // Try again in a minute, and keep serving the last copy until then.
      await e.DB.prepare(
        "UPDATE saved SET at=? WHERE path=? AND part=0 AND at=?",
      )
        .bind(now - (ttl - 60) * 1000, path, now)
        .run();
    }
  const { results } = await e.DB.prepare(
    "SELECT at,body FROM saved WHERE path=? AND part>0 ORDER BY part",
  )
    .bind(path)
    .all<{ at: number; body: string }>();
  if (!results.length) return null;
  return {
    parts: results.map((r) => r.body),
    left: Math.max(0, Math.ceil(ttl - (now - results[0].at) / 1000)),
  };
}
// Marks every list as out of date, for when someone joins or leaves.
export const expire = (e: Env) => e.DB.prepare("UPDATE saved SET at=0").run();
