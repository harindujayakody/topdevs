# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Sri Lankan developers checking where they stand and who is active, often from a phone. Inferred from the site and its issues, not from user interviews.

## Product Purpose

TopDevs ranks public GitHub activity in Sri Lanka. It exists to get people to contribute more, so progress and recent wins matter as much as overall position.

## Positioning

A national board built from public GitHub data: people are listed without signing up, and joining confirms a listing and adds a verified tick.

## Operating Context

- Weeks run Monday 00:00 to Sunday 23:59 Sri Lanka time. Agreed by the owner.
- Weekly points: commits 3, pull requests 5, issues 2, code reviews 3. At most 200 commits, 50 pull requests and 50 code reviews count per person each week. Agreed by the owner.
- Streak points from 4 January 2027: 5 for the first day in a row, 10 for the second, up to 35 for the seventh. A missed day or a new Monday starts again from 5. Agreed by the owner.
- From 4 January 2027: at most 50 issues count per week, and work past the limits earns 1 point for every 10, up to 50 a week. Agreed by the owner.
- There is one ranking, this week's race. It starts from zero every Monday, and finished weeks stay in the database. Stars and followers earn nothing. The rule is in `app/points.ts`. Agreed by the owner.
- The first weekly race counts from 31 December 2026, and there are no winners from before it. Agreed by the owner.
- People with no activity in 60 days are Dormant: unranked and listed in their own tab, with a tag in the all-time list.

## Capabilities and Constraints

- Static Next.js site on Firebase, one Cloudflare Worker on the free plan, D1.
- Profiles refresh in rotation, so numbers can be up to a day old.

## Brand Commitments

- Name: TopDevs. Logo: folded code brackets from `brand/`, in its dark and light versions.
- Main search phrase: Sri Lankan top developers.
- Dark by default, light mode available.
- Inter and Poppins for text, JetBrains Mono for numbers, shadcn/ui components, Lucide icons.
- Gold, silver and bronze for the top three. Green for places gained, red for places lost.

## Evidence on Hand

Public GitHub data only. Never invent prizes, sponsors, user counts or testimonials.

## Product Principles

1. Say how every number is earned.
2. Reward recent work, not only long history.
3. Never imply that a listed person signed up or is verified, unless they joined with GitHub.
4. Anyone can remove themselves, without waiting for the owner.

## Accessibility & Inclusion

Keyboard operable, WCAG AA contrast in both themes, reduced motion respected, and no meaning carried by colour alone.
