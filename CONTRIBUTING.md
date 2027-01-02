# Contributing to TopDevs

Fixes and improvements are welcome. For anything bigger than a small fix, [open an issue](https://github.com/harindujayakody/topdevs/issues/new) first so we can agree on it before you spend time.

## Send a change

1. Fork the repository and create a branch.
2. Set it up with [Run it locally](README.md#run-it-locally). The local database starts empty, and you don't need any keys unless you are working on sign-in or refreshing stats.
3. Make one change per pull request.
4. Run `npm run build`, then `npm test`.
5. Open a pull request to `main`. Say what changed and why, and add a screenshot if it changes how the site looks.

The same checks run on your pull request. For outside contributors they start once the owner allows them, so they may wait a while. The owner reviews every change, and merged changes go live at the next deploy.

## Before you start

- **Design:** follow [DESIGN.md](DESIGN.md) and reuse what is in `components/ui/`. Check phone and desktop sizes, in dark and light.
- **Ranking rules:** points and limits affect everyone listed, so discuss them in an issue first.
- **Database:** add a new file to `migrations/` and never edit an old one. D1's free plan allows 5 million rows read a day, so say how many rows a new query reads.
- **Worker:** the free plan allows 10 ms of CPU per request or job.
- **Dependencies:** explain why a new package is needed.

## What we can't accept

- Lists of people or edits to anyone's points. To be listed, choose "Join with GitHub" on [the site](https://topdevs.web.app).
- Passwords, tokens, email addresses or other private details.

To remove your own profile, [post the opt-out issue](https://github.com/harindujayakody/topdevs/issues/new?template=opt-out.md). To report a security problem, see [SECURITY.md](SECURITY.md).

Contributions are released under the same MIT license as the project.
