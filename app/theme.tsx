"use client";
import { Moon, Sun } from "lucide-react";
export default function Theme() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }
  return (
    <button
      className="theme"
      onClick={toggle}
      aria-label="Switch light or dark theme"
      title="Switch theme"
    >
      <Sun />
      <Moon />
    </button>
  );
}
