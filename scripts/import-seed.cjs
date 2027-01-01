const fs = require('node:fs');
const [seedPath, existingPath, outputPath] = process.argv.slice(2);
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
const existing = JSON.parse(fs.readFileSync(existingPath, 'utf8'))[0].results;
const ids = new Set(existing.map(x => String(x.gid)).filter(x => x !== 'null'));
const logins = new Set(existing.map(x => x.login.toLowerCase()));
let duplicates = 0, invalid = 0;
const statements = [];
for (const row of seed) {
  const login = row.github;
  const id = String(row.github_id);
  if (row.account_type !== 'User' || !Number.isSafeInteger(row.github_id) || row.github_id <= 0 || typeof login !== 'string' || !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)) { invalid++; continue; }
  if (ids.has(id) || logins.has(login.toLowerCase())) { duplicates++; continue; }
  ids.add(id); logins.add(login.toLowerCase());
  statements.push(`INSERT OR IGNORE INTO developers(login,gid,source) VALUES ('${login}','${id}','directory');`);
}
fs.writeFileSync(outputPath, statements.join('\n') + '\n');
console.log(JSON.stringify({input:seed.length, added:statements.length, duplicates, invalid}));
