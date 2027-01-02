<p align="center">
  <a href="https://topdevs.web.app">
    <img src="brand/social/github-preview.png" alt="TopDevs, Sri Lankan top developers on GitHub" width="100%">
  </a>
</p>

<h1 align="center">TopDevs: Sri Lankan top developers on GitHub</h1>

<p align="center">
  <a href="https://topdevs.web.app"><img src="https://img.shields.io/website?url=https%3A%2F%2Ftopdevs.web.app&label=topdevs.web.app" alt="Website status"></a>
  <a href="https://github.com/harindujayakody/topdevs/stargazers"><img src="https://img.shields.io/github/stars/harindujayakody/topdevs" alt="GitHub stars"></a>
  <a href="https://github.com/harindujayakody/topdevs/issues"><img src="https://img.shields.io/github/issues/harindujayakody/topdevs" alt="Open issues"></a>
  <a href="https://github.com/harindujayakody/topdevs/commits/main"><img src="https://img.shields.io/github/last-commit/harindujayakody/topdevs" alt="Last commit"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-0B7285?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Cloudflare-Workers_%2B_D1-F38020?logo=cloudflare&logoColor=white" alt="Cloudflare Workers and D1">
</p>

[TopDevs](https://topdevs.web.app) is a public leaderboard of about 6,400 Sri Lankan developers, built from their public GitHub activity. Find someone by name, handle or language, then open their profile for a year of contributions and their totals.

<p align="center">
  <img src="https://raw.githubusercontent.com/harindujayakody/topdevs/screenshots/ranking.png" width="100%" alt="TopDevs ranking of Sri Lankan top developers, with the top three on gold, silver and bronze panels">
</p>

<table>
  <tr>
    <td width="44%"><img src="https://raw.githubusercontent.com/harindujayakody/topdevs/screenshots/profile.png" alt="Developer profile with a year of contributions, points, streaks and top starred projects"></td>
    <td width="28%"><img src="https://raw.githubusercontent.com/harindujayakody/topdevs/screenshots/phone-week.png" alt="This week's ranking of Sri Lankan developers on a phone"></td>
    <td width="28%"><img src="https://raw.githubusercontent.com/harindujayakody/topdevs/screenshots/phone-streaks.png" alt="Streaks list on a phone"></td>
  </tr>
</table>

<p align="center">
  <a href="https://topdevs.web.app/#projects"><img src="https://raw.githubusercontent.com/harindujayakody/topdevs/screenshots/projects.png" width="100%" alt="Top projects tab: the most starred projects by Sri Lankan developers, with their owners and stars"></a>
</p>

<p align="center">
  <a href="https://topdevs.web.app/ranking-factors"><img src="https://raw.githubusercontent.com/harindujayakody/topdevs/screenshots/ranking-factors.png" width="100%" alt="Ranking factors page: points for commits, pull requests, issues, code reviews and daily streaks"></a>
</p>

## What the leaderboard shows

- This week's ranking, with a countdown, points gained today and arrows for places gained or lost against last week.
- The top 10 from each of the last four weeks.
- Each person's most used language, counted by repositories, and their progress against last week.
- Today's best, ranked only by points earned since midnight in Sri Lanka.
- New members: everyone who joined with GitHub in the last 30 days.
- What each person's commits, pull requests, issues and reviews grew by today.
- The best and current streaks.
- The all-time top 100 by commits, pull requests, issues, stars or followers.
- The 100 most starred projects with their owners, and the top five in each profile.
- A separate Dormant list for people with no activity in the last 60 days.
- A verified tick for everyone who joined with GitHub.

The site opens in dark mode and remembers if you switch to light.

## How Sri Lankan developers are ranked

The ranking is a weekly race. Everyone starts from zero each Monday.

| Activity | Points | Most at full points in a week |
|---|---|---|
| Commit | 3 | 200 |
| Pull request | 5 | 50 |
| Issue | 2 | 50, from 4 January 2027 |
| Code review | 3 | 50 |
| Day in a row with a contribution, from 4 January 2027 | 5, 10, 15 and so on up to 35 on day seven | 140 points |
| Work past those limits, from 4 January 2027 | 1 for every 10, all kinds added together | 50 points |

A missed day starts the streak again from 5, and so does every Monday. The limits stop sheer volume from winning. Stars and followers earn no points but have their own all-time lists. Stars come from a person's top 100 public non-fork repositories. Points measure public activity, not skill. The rule lives in `app/points.ts`, which the Worker and the site share.

The [ranking factors page](https://topdevs.web.app/ranking-factors) explains each rule and how a week runs. Arrows compare someone's place now with their final place last week. A streak is a run of days with at least one contribution, counted over the past 365 days.

A week runs from Monday 00:00 to Sunday 23:59, Sri Lanka time. GitHub counts whole days and may date work by UTC, so the final count starts at 05:30 on Monday. Each finished week's top 10 is saved once, by numeric GitHub ID, and isn't recounted. The first race opened partway through its week, on 31 December 2026, and nothing earlier is kept. The all-time list uses raw totals with no score.

## Join, correct or remove a profile

To join, choose "Join with GitHub" on [the site](https://topdevs.web.app). To correct a listing, [open an issue](https://github.com/harindujayakody/topdevs/issues/new) with the public handle. Issues are public, so leave out passwords and private details.

## Data and consent

The dataset came from GitHub's public API, public repository records and the [DevRank LK](https://github.com/ktauchathuranga/devrank-lk) repository. It contains no private account data, passwords or private repositories.

Most people were added from these public sources and did not sign up. A listing doesn't mean the person endorses TopDevs or has a verified location.

**To opt out, [post the ready-made issue](https://github.com/harindujayakody/topdevs/issues/new?template=opt-out.md) from the account you want removed.** It happens automatically within a minute or two. A GitHub Action tells the Worker, which asks GitHub who opened the issue and removes only that account: its profile, points and sign-in details. We keep the numeric GitHub ID so the profile isn't added again. Joining with GitHub brings it back.

## Tech stack

| Part | Tools |
|---|---|
| Site | Next.js 16 (static export), React 19, TypeScript, Tailwind CSS 4 |
| Interface | shadcn/ui, Radix UI, Lucide icons, Inter, Poppins, JetBrains Mono |
| API and scheduled jobs | Cloudflare Workers |
| Database | Cloudflare D1, Drizzle ORM |
| Sign-in | Better Auth with GitHub OAuth |
| Data | GitHub GraphQL and REST APIs |
| Hosting | Firebase Hosting for the site, Cloudflare for the Worker |

## Run it locally

You need Node 24 and npm.

    npm ci
    npm run build
    npm run migrate
    npm run dev

Open http://localhost:8787. Leave `NEXT_PUBLIC_WORKER_URL` unset so the page uses your local Worker. `npm test` runs the type check, then the Worker tests against a temporary local D1.

To test sign-in, create a separate GitHub OAuth app with the callback `http://localhost:8787/api/auth/callback/github`. Put these in `.dev.vars`, which Git ignores:

| Secret | Value |
|---|---|
| `BETTER_AUTH_URL` | The Worker's origin |
| `BETTER_AUTH_SECRET` | A random value of at least 32 bytes |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From your OAuth app |
| `GITHUB_TOKEN` | A token with public access only, used to fetch stats |

Sign-in stays off until all five are set.

## How it works

The Worker reads rankings from D1 and refreshes them with three jobs, all running every minute. Two fetch two profiles each, pending people first. The third counts weekly activity in groups of up to 40, starting with finished weeks. Active profiles refresh at most once a day and dormant ones once a week. A full pass over 6,400 profiles takes about 27 hours. Signing in updates that person's profile and points at once.

| Public endpoint | Returns | Rebuilt every |
|---|---|---|
| `/api/board` | This week's top 100 and the totals | 20 minutes |
| `/api/board/all` | Everyone active or pending, loaded for search, filters and "Show more" | 30 minutes |
| `/api/projects` | The 100 most starred projects | 1 hour |
| `/api/board/new` | Who joined with GitHub in the last 30 days | 20 minutes |
| `/api/board/dormant` | Dormant people | 1 hour |
| `/api/records` | The top 100 for each all-time total and streak | 6 hours |
| `/api/weeks` | The live week and up to four finished weeks | 15 minutes |
| `/api/llms.txt` | [llms.txt](https://topdevs.web.app/llms.txt) plus this week's top 10 and recent winners | 30 minutes |
| `/api/person/<login>` | One person's contributions and lifetime totals | 6 hours |

Each list is saved in D1 and rebuilt at most that often, whatever the traffic, because D1's free plan reads 5 million rows a day and then stops. A person's page is cached by Cloudflare instead. Browsers also keep each list for up to 5 minutes and a person for an hour. Someone who joins shows up at the next rebuild, and opting out marks every list for rebuilding straight away.

Joining goes through GitHub and back to the site, and the session ends once the person is listed. We store their GitHub ID and email for sign-in, and the public endpoints never return the email.

## Deploy

Production uses `https://topdevs.infiax.workers.dev` for the Worker and for `BETTER_AUTH_URL`. Its OAuth callback is `https://topdevs.infiax.workers.dev/api/auth/callback/github`. Forks need their own D1 binding, Firebase site and allowed origin.

Run the migrations before deploying the Worker, because its queries need the new columns. `0009` is the exception: it removes a column the previous Worker still reads, so deploy the Worker first.

    NEXT_PUBLIC_WORKER_URL=https://topdevs.infiax.workers.dev npm run build
    npx wrangler d1 migrations apply topdevs --remote
    npx wrangler deploy
    firebase deploy --only hosting --project topdevs-lk-67251

Logos, icons and brand colours are in [`brand/`](brand/README.md).

## Articles

[Sri Lankan Developer Rankings: the TopDevs leaderboard](https://harindujayakody.com/blog/sri-lankan-developer-rankings-topdevs/) explains how and why TopDevs was built. It is also on [dev.to](https://dev.to/harindujayakody/sri-lankan-developer-rankings-i-built-a-weekly-github-leaderboard-on-free-tiers-1bng) and [Medium](https://harindujayakody.medium.com/sri-lankan-developer-rankings-i-built-a-weekly-github-leaderboard-0365c8665843).

## Contributing

Fork the repository, make your change and open a pull request. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, checks and what we can accept. Report security problems [privately](SECURITY.md).

## Credits

TopDevs was inspired by [DevRank LK](https://github.com/ktauchathuranga/devrank-lk) by Ashen Chathuranga. The original roster, ranking method, GraphQL query and exclusions come from its commit 44cb5b9, under [the MIT license](LICENSE.upstream).

The launch data had 43 entries from that roster, the individual requests [#70](https://github.com/ktauchathuranga/devrank-lk/pull/70), [#76](https://github.com/ktauchathuranga/devrank-lk/pull/76) and [#81](https://github.com/ktauchathuranga/devrank-lk/pull/81), and 482 more public profiles from [@missarii's directory contribution](https://github.com/ktauchathuranga/devrank-lk/pull/87). A later import added 4,524 deduplicated profiles.
