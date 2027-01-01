import fs from "node:fs";
const read = (name) => JSON.parse(fs.readFileSync("data/" + name + ".json"));
const { rankings, generated_at } = read("rankings");
const q = (value) => "'" + value.replaceAll("'", "''") + "'";
const rows = read("users").map(({ github }) => {
  const p = rankings.find(
    (r) => r.login.toLowerCase() === github.toLowerCase(),
  );
  const id = p?.avatar_url.match(/\/u\/(\d+)/)?.[1];
  return (
    "INSERT OR IGNORE INTO developers(login,gid,profile,updated) VALUES (" +
    [
      q(github),
      id ? q(id) : "NULL",
      p ? q(JSON.stringify(p)) : "NULL",
      p ? q(generated_at) : "''",
    ].join(",") +
    ");"
  );
});
fs.writeFileSync("migrations/0002_import.sql", rows.join("\n"));
