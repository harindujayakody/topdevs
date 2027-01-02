# Design

GitHub's darkest black, contribution green, and three solid sheets of medal metal. Tokens live in `app/style.css`.

## Colour

| Token | Dark | Light | Use |
|---|---|---|---|
| background | #010409 | #ffffff | Page |
| card | #0d1117 | #ffffff | Tables, inputs, dialogs |
| muted | #151b23 | #f6f8fa | Table heads, hover, profile header |
| border | #3d444d | #d1d9e0 | Every edge, instead of shadows |
| foreground / muted-foreground | #f0f6fc / #9198a1 | #1f2328 / #59636e | Text |
| primary | #238636 | #1f883d | Join and Continue only |
| up / down | #3fb950 / #ff7b72 | #13692b / #b81e29 | Places and points gained or lost |
| tab | #f78166 | #fd8c73 | Active tab underline |
| heat 0 to 4 | GitHub's contribution scale | GitHub's contribution scale | Graphs, week strip, confetti |
| gold / silver / bronze | #f2c14b / #c8d1dc / #e09a62 | same | Places 1 to 3 only |

Metal is always a flat, solid fill with `--ink` (#0d1117) on top, in both themes. `.place-1` to `.place-3` choose it, `.metal` paints a panel, and `.metal-row` tints a table row when a list is filtered or sorted another way. No gradients or glow.

## Type

- Poppins 700 and 800: headings, and names on metal.
- Inter: everything else.
- JetBrains Mono: every number people compare.

## Components

- shadcn/ui in `components/ui`, unmodified except for a slight blur behind dialogs. Lucide icons. The laurel in `app/parts.tsx` is the one custom icon.
- `Board` is every ranked list: the `Leaders` panels for places 1 to 3, then one table. Below 1024px the table shows one number, chosen from a select.
- `Graph` is a person's real year of contributions. On metal it is drawn in ink.
- `Verified` is the tick for people who joined with GitHub: blue, or ink on metal.
- Phones (below 768px) replace the tabs with `BottomBar` and the `Drawer`, which follows the finger on iOS's sheet curve over a slight blur.
- The footer spells TOPDEVS as a contribution graph.
- Past winners and the Monday popup use the same metal for places 1 to 3.
- `Move` always pairs an arrow with the number, and has a screen-reader label.
- All dialogs use the shadcn Dialog, one open at a time.

## Layout and motion

- Content is at most 80rem wide. Panels have a 12px radius and controls 6px.
- Motion is limited to dialogs, the phone menu, the popup's cards and its confetti. Reduced motion removes the confetti and all movement.
