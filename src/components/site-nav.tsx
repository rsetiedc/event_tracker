"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconMenu, IconMoon, IconSun } from "./icons";
import { SITE_LINKS } from "@/lib/site-links";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <span className="brand__mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      Signal Deck
      {compact ? null : <span className="brand__ver">v1</span>}
    </span>
  );
}

export default function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    setTheme(current === "light" ? "light" : "dark");
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("sd-theme", next);
    } catch {
      // storage unavailable (private mode): theme still applies for this page view
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="site-nav">
      <div className="site-nav__inner">
        <Link href="/" aria-label="Signal Deck home" className="site-nav__brand">
          <Brand />
        </Link>

        <nav className="site-nav__links" aria-label="Primary">
          {SITE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={isActive(link.href) ? "is-active" : undefined}
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="site-nav__actions">
          <button
            type="button"
            className="site-nav__theme"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {theme === "dark" ? <IconSun size={16} /> : <IconMoon size={16} />}
          </button>
          <button
            type="button"
            className="site-nav__toggle"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <IconMenu size={16} />
            <span>{open ? "Close" : "Menu"}</span>
          </button>
        </div>
      </div>

      <div id="site-menu" className={`site-nav__sheet${open ? " is-open" : ""}`} hidden={!open}>
        <button type="button" className="site-nav__sheet-theme" onClick={toggleTheme}>
          {theme === "dark" ? <IconSun size={16} /> : <IconMoon size={16} />}
          <span>{theme === "dark" ? "Light theme" : "Dark theme"}</span>
        </button>
        <nav aria-label="Mobile">
          {SITE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={isActive(link.href) ? "is-active" : undefined}
              aria-current={isActive(link.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link href="/data" className="btn btn--primary site-nav__sheet-cta" onClick={() => setOpen(false)}>
            Upload event sheet
          </Link>
        </nav>
      </div>
    </header>
  );
}
