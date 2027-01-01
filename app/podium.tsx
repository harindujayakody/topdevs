"use client";
import { Medal } from "lucide-react";
import { cn } from "cn";
import { Avatar, Move } from "./parts";
import { number } from "./data";

export type Place = {
  login: string;
  name?: string | null;
  avatar_url?: string;
  was?: number | null;
  value: number;
  facts: [string, number][];
};
const order = ["lg:order-2", "lg:order-1", "lg:order-3"];
export function Podium({
  places,
  unit,
  onOpen,
}: {
  places: Place[];
  unit: string;
  onOpen: (login: string) => void;
}) {
  return (
    <ol className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.18fr)_minmax(0,1fr)] lg:items-end lg:gap-4">
      {places.map((p, i) => (
        <li key={p.login} className={cn(`place-${i + 1}`, order[i])}>
          <button
            onClick={() => onOpen(p.login)}
            className={cn(
              "medal flex w-full flex-col rounded-2xl border p-4 text-left shadow-(--shade) transition-transform duration-200 hover:-translate-y-1 sm:p-5",
              i === 0 && "lg:pb-9",
            )}
          >
            <span className="flex w-full items-center gap-3">
              <Avatar
                p={p}
                className={cn(
                  "ring-2 ring-(--metal) ring-offset-2 ring-offset-card",
                  i === 0 ? "size-14 sm:size-16" : "size-12",
                )}
              />
              <span className="min-w-0 flex-1">
                <strong
                  className={cn(
                    "block truncate font-heading font-semibold",
                    i === 0 && "sm:text-lg",
                  )}
                >
                  {p.name || p.login}
                </strong>
                <span className="block truncate text-sm text-muted-foreground">
                  @{p.login}
                </span>
              </span>
              <span className="flex flex-col items-center gap-1 text-(--metal)">
                <Medal className={i === 0 ? "size-8" : "size-6"} aria-hidden />
                <span className="font-mono text-sm font-semibold">
                  <span className="sr-only">Place </span>
                  {i + 1}
                </span>
              </span>
            </span>
            <span className="mt-4 flex items-baseline gap-2 sm:mt-6">
              <span
                className={cn(
                  "font-mono font-semibold tracking-tight text-(--metal)",
                  i === 0 ? "text-4xl sm:text-5xl" : "text-3xl",
                )}
              >
                {number(p.value)}
              </span>
              <span className="text-sm text-muted-foreground">{unit}</span>
              <span className="ml-auto">
                <Move now={i + 1} was={p.was} />
              </span>
            </span>
            <span className="mt-4 hidden w-full justify-between gap-3 sm:flex">
              {p.facts.map(([label, n]) => (
                <span key={label} className="min-w-0">
                  <span className="block font-mono text-sm font-medium">
                    {number(n)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {label}
                  </span>
                </span>
              ))}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
