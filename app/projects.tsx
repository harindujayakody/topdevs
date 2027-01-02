"use client";
import { Star } from "lucide-react";
import { cn } from "cn";
import { Avatar, Language, Verified } from "./parts";
import { number, type Project } from "./data";

export function Projects({
  projects,
  onOpen,
}: {
  projects: Project[];
  onOpen: (login: string) => void;
}) {
  return (
    <ol className="overflow-hidden rounded-lg border bg-card">
      {projects.map((p, i) => (
        <li
          key={p.login + "/" + p.repo}
          className={cn(
            "relative flex items-center gap-3 border-b px-4 py-4 transition-colors last:border-0 sm:gap-5 sm:px-6",
            i < 3 ? `metal place-${i + 1} border-0 sm:py-6` : "hover:bg-muted",
          )}
        >
          <span
            className={cn(
              "w-9 shrink-0 font-mono leading-none font-extrabold tracking-tighter sm:w-12",
              i < 3 ? "text-4xl sm:text-6xl" : "text-lg text-muted-foreground",
            )}
          >
            <span className="sr-only">Place </span>
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <a
              href={`https://github.com/${p.login}/${p.repo}`}
              className={cn(
                "relative z-10 font-heading leading-tight font-extrabold wrap-anywhere hover:underline",
                i < 3 ? "text-xl sm:text-3xl" : "text-lg",
              )}
            >
              {p.repo}
            </a>
            {p.about && (
              <p
                className={cn(
                  "mt-1 line-clamp-2 max-w-prose text-sm text-pretty",
                  i > 2 && "text-muted-foreground",
                )}
              >
                {p.about}
              </p>
            )}
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <button
                onClick={() => onOpen(p.login)}
                className="flex min-w-0 items-center gap-2 font-medium after:absolute after:inset-0"
              >
                <Avatar p={p} className="size-6" />
                <span className="truncate">
                  {p.name || p.login}
                  <Verified p={p} />
                </span>
              </button>
              <Language name={p.language} />
            </p>
          </div>
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 font-mono font-extrabold tracking-tighter",
              i < 3 ? "text-2xl sm:text-4xl" : "text-lg",
            )}
          >
            <Star
              aria-hidden
              className={i < 3 ? "size-5 sm:size-7" : "size-4 text-(--stars)"}
            />
            {number(p.stars)}
            <span className="sr-only"> stars</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
