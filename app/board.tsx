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
import { number, read, WORK, type Column, type Entry } from "./data";
import { Leaders } from "./leaders";
import {
  Avatar,
  DormantTag,
  Gains,
  Language,
  Move,
  Progress,
  Verified,
} from "./parts";

// Every list on the site: the top 3 as metal panels, then one table.
// `byRank` lists are ranked by whichever column is sorted, such as the all-time top 100.
export function Board({
  rows,
  columns,
  title,
  leaders = false,
  reasons,
  byRank = false,
  tags = byRank,
  filter = "",
  more,
  empty,
  onOpen,
}: {
  rows: Entry[];
  columns: Column[];
  // On phones, shares a line with the choice of column.
  title?: string;
  leaders?: boolean;
  // Heads the column that shows what earned the points.
  reasons?: string;
  byRank?: boolean;
  // Mark dormant people.
  tags?: boolean;
  filter?: string;
  // Set while only the first part of the list is loaded.
  more?: () => void;
  empty: React.ReactNode;
  onOpen: (login: string) => void;
}) {
  const [key, sort] = useState(columns[0].key);
  const [reverse, flip] = useState(false);
  const page = byRank ? 100 : 50;
  const [limit, extend] = useState(page);
  useEffect(() => extend(page), [filter, key, reverse, page]);
  let sorted = [...rows].sort(
    (a, b) => (read(b, key) ?? -1) - (read(a, key) ?? -1),
  );
  if (byRank)
    sorted = sorted
      .filter((r) => read(r, key))
      .slice(0, 100)
      .map((r, i) => ({ ...r, rank: i + 1 }));
  // People without stats stay last in either direction.
  if (reverse)
    sorted = [
      ...sorted.filter((r) => read(r, key) != null).reverse(),
      ...sorted.filter((r) => read(r, key) == null),
    ];
  if (!sorted.length)
    return (
      <div className="rounded-md border bg-card px-6 py-14 text-center text-muted-foreground">
        {empty}
      </div>
    );
  const value = columns.find((c) => c.key === key)!;
  const top =
    leaders &&
    !reverse &&
    // Right after Monday midnight nobody has points, so there is nobody to celebrate.
    sorted.length >= 3 &&
    !!read(sorted[2], key) &&
    (byRank || key === columns[0].key);
  const listed = top ? sorted.slice(3) : sorted;
  const Arrow = reverse ? ArrowUp : ArrowDown;
  function choose(next: string, backwards: boolean) {
    flip(backwards);
    sort(next);
    // Part of a list cannot be sorted another way.
    if (next !== columns[0].key || backwards) more?.();
  }
  return (
    <div className="arrive">
      <div className="mb-3 flex items-center justify-end gap-2 lg:hidden">
        {title && <h2 className="mr-auto text-xl md:hidden">{title}</h2>}
        <span id="sort" className="text-sm text-muted-foreground">
          Rank by
        </span>
        <Select value={key} onValueChange={(next) => choose(next, false)}>
          <SelectTrigger aria-labelledby="sort" className="bg-muted">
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
      {top && (
        <Leaders
          people={sorted.slice(0, 3)}
          value={value}
          facts={columns.filter((c) => c.key !== key).slice(0, 4)}
          onOpen={onOpen}
        />
      )}
      {!!listed.length && (
        <div className="overflow-hidden rounded-md border bg-card">
          <table className="w-full table-fixed">
            <thead className="border-b bg-muted text-sm text-muted-foreground">
              <tr>
                <th className="w-12 py-3 pl-3 text-left font-semibold sm:w-29 sm:pl-6">
                  <span className="max-sm:sr-only">Rank</span>
                  <span aria-hidden className="sm:hidden">
                    #
                  </span>
                </th>
                <th className="py-3 text-left font-semibold">Developer</th>
                <th className="hidden w-36 py-3 pr-4 text-left font-semibold md:table-cell">
                  Language
                </th>
                {reasons && (
                  <th className="hidden w-60 py-3 text-left font-semibold xl:table-cell">
                    {reasons}
                  </th>
                )}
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
                      "w-18 pr-3 sm:w-26 text-right font-semibold sm:pr-4 md:w-28 lg:w-26 xl:w-24",
                      key !== c.key && "hidden lg:table-cell",
                    )}
                  >
                    <button
                      onClick={() => choose(c.key, key === c.key && !reverse)}
                      className={cn(
                        "inline-flex items-center gap-1 py-3 hover:text-foreground",
                        key === c.key && "text-foreground",
                      )}
                    >
                      {key === c.key && (
                        <Arrow className="size-4" aria-hidden />
                      )}
                      {c.label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listed.slice(0, limit).map((p) => {
                const medal = !!p.rank && p.rank < 4;
                return (
                  <tr
                    key={p.login}
                    className={cn(
                      "relative border-b transition-colors last:border-0 hover:bg-muted",
                      medal && `metal-row place-${p.rank}`,
                    )}
                  >
                    <td className="py-3 pl-3 sm:pl-6">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "font-mono text-lg font-extrabold",
                            medal &&
                              "grid size-8 place-items-center rounded-full bg-metal text-ink",
                            !p.rank && "text-muted-foreground",
                            p.rank! > 99 && "max-sm:text-sm",
                          )}
                        >
                          {p.rank || "–"}
                        </span>
                        <span className="max-sm:hidden">
                          <Move now={p.rank} was={p.was} />
                        </span>
                      </span>
                    </td>
                    <td className="py-3 pr-1 sm:pr-3">
                      <span className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                        <Avatar p={p} className="max-[359px]:hidden" />
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center">
                            <button
                              onClick={() => onOpen(p.login)}
                              className="line-clamp-2 text-left text-[0.9375rem] leading-snug font-semibold after:absolute after:inset-0 wrap-break-word sm:text-base"
                            >
                              {p.name || p.login}
                            </button>
                            <Verified p={p} />
                          </span>
                          <span className="flex items-center gap-x-2.5 text-sm text-muted-foreground">
                            <span className="truncate">@{p.login}</span>
                            <span className="flex max-w-3/5 shrink-0 md:hidden">
                              <Language name={p.languages?.[0]} />
                            </span>
                            {tags && p.dormant && <DormantTag />}
                          </span>
                          {reasons && !!p.rank && (
                            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm lg:hidden">
                              <span className="contents sm:hidden">
                                <Move now={p.rank} was={p.was} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <Gains p={p} />
                              </span>
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="hidden py-3 pr-4 md:table-cell">
                      <Language name={p.languages?.[0]} />
                    </td>
                    {reasons && (
                      <td className="hidden py-3 pr-3 text-xs whitespace-nowrap xl:table-cell">
                        {!!p.rank && (
                          <>
                            <Gains
                              p={p}
                              className="flex flex-nowrap gap-x-2 [&_svg]:size-3.5"
                            />
                            {!!p.race?.[1] && (
                              <span className="mt-0.5 block">
                                <Progress race={p.race} />
                              </span>
                            )}
                          </>
                        )}
                      </td>
                    )}
                    {columns.map((c) => {
                      const n = read(p, c.key);
                      const added = p.today?.[WORK.indexOf(c.key)];
                      return (
                        <td
                          key={c.key}
                          className={cn(
                            "pr-3 text-right font-mono tabular-nums sm:pr-4",
                            key === c.key
                              ? "text-lg font-extrabold"
                              : "hidden text-sm text-muted-foreground lg:table-cell",
                          )}
                        >
                          {n == null ? (
                            <span className="text-sm font-normal text-muted-foreground">
                              –<span className="sr-only"> Not known yet</span>
                            </span>
                          ) : c.date ? (
                            <span className="text-sm whitespace-nowrap">
                              {new Date(n).toLocaleDateString("en-GB", {
                                day: "numeric",
                                month: "short",
                                timeZone: "Asia/Colombo",
                              })}
                            </span>
                          ) : (
                            number(n)
                          )}
                          {c.key === "points" && !!p.gained && (
                            <span className="block text-xs font-bold whitespace-nowrap text-up">
                              +{number(p.gained)}
                              <span className="max-sm:sr-only"> today</span>
                            </span>
                          )}
                          {!!added && (
                            <span className="block text-xs text-up">
                              +{number(added)}
                              <span className="sr-only"> today</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(listed.length > limit || more) && (
        <div className="mt-5 text-center">
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              extend((n) => n + 50);
              if (listed.length <= limit + 50) more?.();
            }}
          >
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
