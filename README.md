# TopDevs

[Open the Sri Lankan developer leaderboard](https://topdevs.web.app)

TopDevs ranks public GitHub activity. Search by name or handle, filter by language, and open a profile to see its activity breakdown. The default theme is black. The theme switch remembers your choice and respects reduced motion.

## Credits and data

Inspired by [DevRank LK](https://github.com/ktauchathuranga/devrank-lk) by Ashen Chathuranga (@ktauchathuranga). The original roster, ranking method, GraphQL query and exclusions derive from commit 44cb5b9. See [the upstream MIT license](LICENSE.upstream).

The launch database includes 43 original entries, the individual requests [#70](https://github.com/ktauchathuranga/devrank-lk/pull/70), [#76](https://github.com/ktauchathuranga/devrank-lk/pull/76) and [#81](https://github.com/ktauchathuranga/devrank-lk/pull/81), and 482 additional public profiles from [@missarii’s directory contribution](https://github.com/ktauchathuranga/devrank-lk/pull/87). We counted overlapping handles once. Nine unavailable directory accounts were excluded and two original accounts remain unranked.

Directory listings do not indicate signup, endorsement or verified residence. For removal or correction, [open an issue](https://github.com/harindujayakody/topdevs/issues/new) with your public handle. Never post credentials or private information.

The raw score is 3 × commits + 5 × pull requests + 2 × issues + 4 × stars + followers. Activity covers the past year. Stars come from the top 100 public non-fork repositories. The leader receives 1,000 and displayed scores are rounded. Sort order uses raw points. This measures activity rather than skill.

## Local development

Use Node 24 and npm. Leave NEXT_PUBLIC_WORKER_URL unset to serve the board from your local Worker.

    npm ci
    npm run build
    npm run migrate
    npm run dev

Open http://localhost:8787. Run npm test for TypeScript checks and Worker tests against a temporary local D1. Use a separate GitHub OAuth app for local testing. Set the callback to http://localhost:8787/api/auth/callback/github. Local secrets belong in .dev.vars and must never be committed.

## Hosting and sign-in

Next.js exports static assets to Firebase Hosting and Cloudflare Workers Assets. The Worker serves public data from D1 and runs Better Auth with Drizzle. The join form posts to the Worker, which sends visitors to GitHub, enrolls them, ends the session and returns them to the site. The board is cached at the edge for five minutes and purged after someone joins. Enrollment uses the numeric GitHub identity from the authenticated session. The board never returns email addresses or session records.

The production Worker is https://topdevs.infiax.workers.dev. Use that origin for BETTER_AUTH_URL and https://topdevs.infiax.workers.dev/api/auth/callback/github for the OAuth callback. Set BETTER_AUTH_SECRET to a unique random secret of at least 32 bytes. Store GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and a dedicated public-only GITHUB_TOKEN as Worker secrets. The token is for GitHub GraphQL refreshes. Sign-in stays disabled until configuration is complete. A scheduled Worker attempts up to five profiles with known numeric GitHub IDs every minute, prioritizing the least recently attempted. A complete rotation of roughly 5,000 profiles takes about 17 hours when requests succeed, and each profile refreshes at most once a day. Profiles with no contributions in the last 90 days are marked dormant, left out of the ranking and rechecked weekly. The displayed date is the latest profile update.

For a release set NEXT_PUBLIC_WORKER_URL to the production Worker origin without a trailing slash at build time. Verify the target project and database before deploying. Forks need their own D1 binding, Firebase site and CORS origin.

    NEXT_PUBLIC_WORKER_URL=https://topdevs.infiax.workers.dev npm run build
    npx wrangler d1 migrations apply topdevs --remote
    npx wrangler deploy
    firebase deploy --only hosting --project topdevs-lk-67251

The production board, mobile layout and theme persistence were checked in Chromium. The OAuth callback and idempotent registration were exercised with simulated GitHub data.
