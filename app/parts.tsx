"use client";
import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "cn";
import {
  Avatar as Frame,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { weekEnd, type Person } from "./data";

export function Avatar({
  p,
  className,
}: {
  p: Pick<Person, "login" | "avatar_url">;
  className?: string;
}) {
  return (
    <Frame className={cn("size-9", className)}>
      <AvatarImage
        alt=""
        loading="lazy"
        src={p.avatar_url || `https://github.com/${p.login}.png?size=96`}
      />
      <AvatarFallback>{p.login[0].toUpperCase()}</AvatarFallback>
    </Frame>
  );
}
export function Move({ now, was }: { now: number; was?: number | null }) {
  if (!was || !now) return null;
  const by = was - now;
  const Icon = by > 0 ? ArrowUp : by < 0 ? ArrowDown : Equal;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-mono text-xs font-medium",
        by > 0 ? "text-up" : by < 0 ? "text-down" : "text-muted-foreground",
      )}
    >
      <Icon className="size-3" aria-hidden />
      <span aria-hidden>{by ? Math.abs(by) : ""}</span>
      <span className="sr-only">
        {by ? `${by > 0 ? "Up" : "Down"} ${Math.abs(by)} places` : "No change"}
      </span>
    </span>
  );
}
export function DormantTag() {
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Dormant
    </Badge>
  );
}
export function Countdown() {
  const [now, tick] = useState(0);
  useEffect(() => {
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = now ? Math.floor((weekEnd(now) - now) / 1000) : 0;
  const parts = [
    ["days", Math.floor(left / 86400)],
    ["hrs", Math.floor(left / 3600) % 24],
    ["min", Math.floor(left / 60) % 60],
    ["sec", left % 60],
  ] as const;
  return (
    <div role="timer" aria-label="Time left this week">
      <p className="text-sm text-muted-foreground md:whitespace-nowrap">
        This week ends Monday, 5:30 AM Sri Lanka time
      </p>
      <div className="mt-2 flex gap-3 min-[360px]:gap-5">
        {parts.map(([unit, n]) => (
          <div key={unit} className="flex items-baseline gap-1">
            <span className="font-mono text-3xl font-semibold tabular-nums">
              {now ? String(n).padStart(2, "0") : "––"}
            </span>
            <span className="text-sm text-muted-foreground">{unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
// Half a laurel wreath; mirror it for the other side.
export function Laurel({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 30 60"
      className={className}
      aria-hidden
      fill="currentColor"
    >
      <path
        d="M27 57C12 50 5 36 9 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {[
        [9, 7, -5],
        [5, 17, -32],
        [13, 16, 28],
        [4, 28, -42],
        [13, 27, 18],
        [7, 39, -55],
        [16, 37, 6],
        [13, 49, -68],
        [22, 46, -8],
      ].map(([x, y, turn]) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx="2.6"
          ry="6"
          transform={`rotate(${turn} ${x} ${y})`}
        />
      ))}
    </svg>
  );
}
