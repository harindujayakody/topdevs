export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  JOIN_LIMIT: RateLimit;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  GITHUB_TOKEN: string;
}
export const placeholder = "~";
// GitHub handles can change hands, so look up the current one by numeric ID.
export async function claim(e: Env, id: string): Promise<string> {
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
    e.DB.prepare("UPDATE developers SET login=?1 WHERE gid=?2 AND login<>?1").bind(login, id),
  ]);
  return login;
}
export async function github(e: Env, query: string, variables: object) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + e.GITHUB_TOKEN,
      "User-Agent": "TopDevs",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  return (await res.json()) as any;
}
