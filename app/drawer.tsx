"use client";
import { BookOpen, CircleHelp, Menu, Star, UserX, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useRef, useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import Theme from "./theme";
import { OPT_OUT, REPO, views } from "./views";

const more = [
  ["/ranking-factors", "Ranking factors", BookOpen],
  ["/#faq", "FAQs", CircleHelp],
  [REPO, "Like it? Star us", Star],
  [OPT_OUT, "Opt out", UserX],
] as const;
const row =
  "flex h-12 items-center gap-3.5 rounded-md px-3 font-medium active:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold [&_svg]:size-5 [&_svg]:text-muted-foreground aria-[current=page]:[&_svg]:text-tab";

// The phone menu. It follows the finger and closes with a swipe to the right.
export function Drawer({
  view,
  children,
}: {
  view?: string;
  // Shown at the bottom. Using it closes the menu.
  children?: React.ReactNode;
}) {
  const [open, show] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    on: boolean;
    by: number;
    at: number;
    speed: number;
  } | null>(null);
  function place(by: number, moving: boolean) {
    for (const el of [sheet.current, shade.current])
      if (el) el.style.transition = moving ? "none" : "";
    sheet.current!.style.transform = by ? `translateX(${by}px)` : "";
    shade.current!.style.opacity = by
      ? String(1 - by / sheet.current!.offsetWidth)
      : "";
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const by = e.clientX - d.x;
    if (!d.on) {
      // Up or down is a scroll, not a swipe.
      if (Math.abs(e.clientY - d.y) > Math.max(8, Math.abs(by)))
        return void (drag.current = null);
      if (by < 8) return;
      d.on = true;
      sheet.current!.setPointerCapture(e.pointerId);
    }
    const next = Math.max(0, by);
    d.speed = (next - d.by) / Math.max(1, e.timeStamp - d.at);
    d.by = next;
    d.at = e.timeStamp;
    place(next, true);
  }
  function drop() {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    if (d.by > sheet.current!.offsetWidth * 0.4 || d.speed > 0.5) show(false);
    else place(0, false);
  }
  const close = () => show(false);
  return (
    <Dialog.Root open={open} onOpenChange={show}>
      <Dialog.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-10 md:hidden [&_svg]:size-6!"
          aria-label="Open menu"
        >
          <Menu />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay
          ref={shade}
          className="shade fixed inset-0 z-50 bg-black/50 backdrop-blur-sm md:hidden"
        />
        <Dialog.Content
          ref={sheet}
          aria-describedby={undefined}
          onPointerDown={(e) => {
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              on: false,
              by: 0,
              at: e.timeStamp,
              speed: 0,
            };
          }}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
          onDragStart={(e) => e.preventDefault()}
          className="sheet fixed inset-y-0 right-0 z-50 flex w-[min(20rem,84vw)] touch-pan-y flex-col overflow-y-auto rounded-l-2xl border-l bg-card pb-[env(safe-area-inset-bottom)] outline-none select-none md:hidden"
        >
          <span
            aria-hidden
            className="absolute top-1/2 left-1.5 h-10 w-1 -translate-y-1/2 rounded-full bg-border"
          />
          <div className="flex items-center justify-between py-3 pr-3 pl-6">
            <Dialog.Title className="font-heading text-xl font-extrabold">
              Menu
            </Dialog.Title>
            <span className="flex">
              <Theme />
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close menu">
                  <X />
                </Button>
              </Dialog.Close>
            </span>
          </div>
          <nav aria-label="Menu" className="flex-1 px-3">
            {views.map(([key, label, , Icon]) => (
              <a
                key={key}
                href={"/#" + key}
                onClick={close}
                aria-current={view === key ? "page" : undefined}
                className={row}
              >
                <Icon aria-hidden />
                {label}
              </a>
            ))}
            <hr className="mx-3 my-2" />
            {more.map(([href, label, Icon]) => (
              <a key={href} href={href} onClick={close} className={row}>
                <Icon aria-hidden />
                {label}
              </a>
            ))}
          </nav>
          {children && (
            <div className="p-4" onClick={close}>
              {children}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The main lists, one thumb away. Phones only.
export function BottomBar({ view }: { view?: string }) {
  return (
    <nav
      aria-label="Main lists"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {views.slice(0, 5).map(([key, , label, Icon]) => (
        <a
          key={key}
          href={"/#" + key}
          aria-current={view === key ? "page" : undefined}
          onClick={(e) => {
            if (view !== key) return;
            // Tapping the open tab goes back to the top.
            e.preventDefault();
            scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={cn(
            "flex h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground transition-transform active:scale-92",
            view === key && "font-semibold text-foreground",
          )}
        >
          <Icon
            aria-hidden
            className={cn("size-5.5", view === key && "text-tab")}
          />
          {label}
        </a>
      ))}
    </nav>
  );
}
