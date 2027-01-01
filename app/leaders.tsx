"use client";
import { cn } from "cn";
import { Avatar, Graph, Language, Move } from "./parts";
import { number, read, useActivity, type Column, type Entry } from "./data";

function Leader({
  p,
  place,
  value,
  facts,
  onOpen,
}: {
  p: Entry;
  place: number;
  value: Column;
  facts: Column[];
  onOpen: (login: string) => void;
}) {
  const activity = useActivity(p.login);
  const first = place === 1;
  return (
    <li
      className={cn(
        "metal relative overflow-hidden rounded-lg p-5 sm:p-6",
        `place-${place}`,
        first && "lg:col-span-2",
      )}
    >
      <div
        className={cn(
          "grid gap-x-10 gap-y-5",
          first && "lg:grid-cols-2 lg:items-center",
        )}
      >
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <span
            className={cn(
              "font-mono leading-none font-extrabold tracking-tighter",
              first ? "text-7xl sm:text-9xl" : "text-6xl sm:text-7xl",
            )}
          >
            <span className="sr-only">Place </span>
            {place}
          </span>
          <Avatar
            p={p}
            size={224}
            className={cn(
              "border-3 border-ink",
              first ? "size-16 sm:size-28" : "size-14 sm:size-18",
            )}
          />
          <div className="min-w-0 flex-1">
            <button
              onClick={() => onOpen(p.login)}
              className={cn(
                "line-clamp-2 text-left font-heading leading-tight font-extrabold tracking-tight after:absolute after:inset-0 hover:underline",
                first ? "text-xl sm:text-4xl" : "text-lg sm:text-2xl",
              )}
            >
              {p.name || p.login}
            </button>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-muted-foreground">
              <span className="truncate">@{p.login}</span>
              <Language name={p.languages?.[0]} />
            </p>
          </div>
        </div>
        <div>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <p className="font-mono leading-none font-extrabold tracking-tighter">
              <span className={first ? "text-5xl sm:text-6xl" : "text-4xl"}>
                {number(read(p, value.key) || 0)}
              </span>{" "}
              <span className="font-sans text-base font-semibold tracking-normal">
                {value.unit}
              </span>
            </p>
            <p className="flex items-center gap-2 text-sm font-semibold">
              {!!p.gained && <span>+{number(p.gained)} points this week</span>}
              <Move now={place} was={p.was} solid />
            </p>
          </div>
          <Graph activity={activity} className="mt-4" />
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
            {facts.map((c) => (
              <span key={c.key}>
                <span className="font-mono font-bold">
                  {number(read(p, c.key) || 0)}
                </span>{" "}
                {c.unit}
              </span>
            ))}
            {!!p.streak && (
              <span>
                <span className="font-mono font-bold">{number(p.streak)}</span>{" "}
                streak points
              </span>
            )}
          </p>
        </div>
      </div>
    </li>
  );
}
export function Leaders({
  people,
  value,
  facts,
  onOpen,
}: {
  people: Entry[];
  value: Column;
  facts: Column[];
  onOpen: (login: string) => void;
}) {
  return (
    <ol className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
      {people.map((p, i) => (
        <Leader
          key={p.login}
          p={p}
          place={i + 1}
          value={value}
          facts={facts}
          onOpen={onOpen}
        />
      ))}
    </ol>
  );
}
