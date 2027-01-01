"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, DormantTag, Move } from "./parts";
import { number, type Person } from "./data";

export type Column = { label: string; key: string };
export type Entry = Pick<Person, "login" | "name" | "avatar_url" | "was"> & {
  dormant?: boolean;
  top_languages?: string[];
  rank: number;
};
const colors: Record<string, string> = {
  TypeScript: "#367ac2",
  Python: "#4385aa",
  JavaScript: "#e8bc28",
  Java: "#bc6931",
  Dart: "#12b4ce",
  Go: "#0db0bb",
  PHP: "#8276b1",
  Rust: "#d07855",
  HTML: "#ea643e",
  Kotlin: "#a466dd",
};
const read = (row: Entry, key: string) =>
  (row as unknown as Record<string, number | undefined>)[key];

// `byRank` lists are ranked by whichever column is sorted, such as the all-time top 50.
export function Board({
  rows,
  columns,
  byRank = false,
  max = Infinity,
  empty,
  onOpen,
}: {
  rows: Entry[];
  columns: Column[];
  byRank?: boolean;
  max?: number;
  empty: React.ReactNode;
  onOpen: (login: string) => void;
}) {
  const [key, sort] = useState(columns[0].key);
  const [reverse, flip] = useState(false);
  const [limit, more] = useState(50);
  useEffect(() => more(50), [rows, key, reverse]);
  let sorted = [...rows].sort(
    (a, b) => (read(b, key) ?? -1) - (read(a, key) ?? -1),
  );
  if (byRank)
    sorted = sorted
      .filter((r) => read(r, key))
      .slice(0, max)
      .map((r, i) => ({ ...r, rank: i + 1, was: null }));
  // People without stats stay last in either direction.
  if (reverse)
    sorted = [
      ...sorted.filter((r) => read(r, key) != null).reverse(),
      ...sorted.filter((r) => read(r, key) == null),
    ];
  const Arrow = reverse ? ArrowUp : ArrowDown;
  if (!rows.length || !sorted.length)
    return (
      <div className="rounded-2xl border bg-card px-6 py-14 text-center text-muted-foreground">
        {empty}
      </div>
    );
  return (
    <>
      <div className="mb-3 flex items-center justify-end gap-2 lg:hidden">
        <span id="sort" className="text-sm text-muted-foreground">
          Show
        </span>
        <Select
          value={key}
          onValueChange={(next) => {
            flip(false);
            sort(next);
          }}
        >
          <SelectTrigger aria-labelledby="sort" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {columns.map((c) => (
              <SelectItem key={c.key} value={c.key}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="overflow-hidden rounded-2xl border bg-card">
        <table className="w-full table-fixed text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="w-16 py-3 pl-4 text-left font-medium sm:w-24 sm:pl-6">
                Rank
              </th>
              <th className="py-3 text-left font-medium">Developer</th>
              <th className="hidden w-32 py-3 text-left font-medium xl:table-cell">
                Language
              </th>
              {columns.map((c) => (
                <th
                  key={c.key}
                  aria-sort={
                    key !== c.key
                      ? undefined
                      : reverse
                        ? "ascending"
                        : "descending"
                  }
                  className={cn(
                    "w-28 pr-4 text-right font-medium sm:pr-6 lg:w-25 lg:pr-4 xl:w-28 xl:pr-6",
                    key !== c.key && "hidden lg:table-cell",
                  )}
                >
                  <button
                    onClick={() => {
                      flip(key === c.key && !reverse);
                      sort(c.key);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1 py-3 transition-colors hover:text-foreground",
                      key === c.key && "text-foreground",
                    )}
                  >
                    {key === c.key && (
                      <Arrow className="size-3.5" aria-hidden />
                    )}
                    {c.label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((p) => (
              <tr
                key={p.login}
                className={cn(
                  "relative border-b transition-colors last:border-0 hover:bg-muted",
                  p.rank > 0 && p.rank < 4 && `place-${p.rank}`,
                )}
              >
                <td className="py-3 pl-4 sm:pl-6">
                  <span className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                    <span
                      className={cn(
                        "font-mono font-semibold",
                        p.rank > 0 && p.rank < 4
                          ? "text-(--metal)"
                          : "text-muted-foreground",
                      )}
                    >
                      {p.rank || "–"}
                    </span>
                    <Move now={p.rank} was={p.was} />
                  </span>
                </td>
                <td className="py-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar p={p} />
                    <span className="min-w-0">
                      <button
                        onClick={() => onOpen(p.login)}
                        className="block max-w-full truncate text-left font-medium after:absolute after:inset-0"
                      >
                        {p.name || p.login}
                      </button>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                        <span className="truncate">@{p.login}</span>
                        {/* The Dormant tab already says it. */}
                        {byRank && p.dormant && <DormantTag />}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="hidden py-3 text-muted-foreground xl:table-cell">
                  {p.top_languages?.[0] && (
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{
                          background: colors[p.top_languages[0]] || "#598775",
                        }}
                      />
                      <span className="truncate">{p.top_languages[0]}</span>
                    </span>
                  )}
                </td>
                {columns.map((c) => {
                  const n = read(p, c.key);
                  return (
                    <td
                      key={c.key}
                      className={cn(
                        "pr-4 text-right font-mono tabular-nums sm:pr-6 lg:pr-4 xl:pr-6",
                        key === c.key
                          ? "font-semibold"
                          : "hidden text-muted-foreground lg:table-cell",
                      )}
                    >
                      {n == null ? (
                        <span className="font-sans font-normal text-muted-foreground">
                          Pending
                        </span>
                      ) : (
                        number(n)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > limit && (
        <div className="mt-5 text-center">
          <Button variant="outline" onClick={() => more((n) => n + 50)}>
            Show {Math.min(50, sorted.length - limit)} more
          </Button>
        </div>
      )}
    </>
  );
}
