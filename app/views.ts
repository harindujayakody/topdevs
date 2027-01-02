import {
  BookMarked,
  CalendarDays,
  Flame,
  Infinity as AllTime,
  Medal,
  Moon,
} from "lucide-react";

// Every list: its address, its name, its short name for the bottom bar, its icon.
export const views = [
  ["week", "This week’s ranking", "This week", CalendarDays],
  ["streaks", "Streaks", "Streaks", Flame],
  ["winners", "Past winners", "Winners", Medal],
  ["all-time", "All-time", "All-time", AllTime],
  ["projects", "Top projects", "Projects", BookMarked],
  ["dormant", "Dormant", "Dormant", Moon],
] as const;
export const REPO = "https://github.com/harindujayakody/topdevs";
export const CONTRIBUTE = REPO + "/blob/main/CONTRIBUTING.md";
// Opens a filled-in issue. Posting it from the listed account removes the profile automatically.
export const OPT_OUT = REPO + "/issues/new?template=opt-out.md";
