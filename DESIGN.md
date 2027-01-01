# Design

A scoreboard: graphite ground, neutral controls, and medal metal as the only loud colour. Tokens live in `app/style.css`.

## Colour

| Token | Dark | Light | Use |
|---|---|---|---|
| background | #0d0f12 | #f5f6f8 | Page and dialogs |
| card | #15181d | #ffffff | Table, inputs, podium base |
| muted | #1b1f25 | #eceef2 | Hover, skeletons |
| foreground / muted-foreground | #eef0f3 / #9aa3b0 | #14171c / #545d6a | Text |
| gold / silver / bronze | #ecbd4f / #c3ccd7 / #dc955f | #855c00 / #4f5a67 / #934a17 | Places 1 to 3 only |
| up / down | #55cf92 / #f58078 | #0b7445 / #b42c25 | Rank movement only |
| heat | #43c383 | #17975a | Activity calendar only |

`.place-1`, `.place-2` and `.place-3` set `--metal`. `.medal` paints a card with it. Primary buttons are neutral, never coloured. Confetti may reuse these colours.

The logo keeps its own mint and is the only mint on the page. Do not recolour it.

## Type

- Poppins 600: headings and names on podium cards.
- Inter: everything else.
- JetBrains Mono: every number people compare. Use `tabular-nums` where digits change or line up.

## Components

- shadcn/ui in `components/ui`, unmodified. Lucide icons. The laurel in `app/parts.tsx` is the one custom icon.
- `Board` is the only table. It takes columns; below 1024px it shows one column, chosen from a select.
- `Podium` is for the top three of a live ranking. Past winners use plain lists.
- All dialogs use the shadcn Dialog, one open at a time.
- Movement always pairs an arrow with the number, and has a screen-reader label.

## Layout and motion

- Content is at most 72rem wide. Cards use a 1rem radius; only podium and winner cards have a shadow.
- Motion is limited to hover lift, dialogs and the Monday popup. Reduced motion removes the confetti and all movement.
