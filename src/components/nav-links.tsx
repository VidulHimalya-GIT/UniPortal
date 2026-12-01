"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/lib/auth-actions";
import { Icon, type IconName } from "./icons";

type NavLink = { href: string; label: string; icon: IconName };
type User = { name: string | null; email: string; role: string };

/** Topbar, sidebar and the phone drawer: the intranet shell around every signed-in page. */
export function AppShell({ links, user }: { links: NavLink[]; user: User }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // Close the drawer when the page changes.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    navRef.current?.querySelector<HTMLElement>("a[aria-current], a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const initials = (user.name ?? user.email).split(/[\s.@]+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[4.5rem] items-center gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-controls="app-sidebar"
          aria-expanded={open}
          aria-label={open ? "Close navigation" : "Open navigation"}
          className="-ml-1 grid size-10 pointer-coarse:size-11 place-items-center rounded-lg text-ink hover:bg-sunken lg:hidden"
        >
          <Icon name={open ? "close" : "menu"} />
        </button>

        <Link href="/" className="flex shrink-0 items-center gap-3 lg:w-56">
          <Image src="/uniportal-mark.svg" alt="" width={37} height={40} priority unoptimized className="h-10 w-auto" />
          <span className="leading-tight">
            <span className="block font-display text-lg font-bold tracking-tight text-ink">UniPortal</span>
            <span className="hidden text-xs font-medium text-muted sm:block">IIT student intranet</span>
          </span>
        </Link>

        {path !== "/search" && (
          <form action="/search" role="search" className="mx-auto hidden w-full max-w-xl md:block">
            <label htmlFor="site-search" className="sr-only">Search UniPortal</label>
            <div className="group flex h-11 items-center gap-3 rounded-lg border border-line bg-canvas px-3.5 text-muted focus-within:border-line-strong focus-within:bg-surface">
              <Icon name="search" className="size-[1.1rem] shrink-0" />
              <input id="site-search" name="q" type="search" placeholder="Modules, rooms, lecturers, notices…" className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
            </div>
          </form>
        )}

        <div className="ml-auto flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-lg bg-night text-sm font-semibold text-on-night" aria-hidden="true">{initials}</div>
          <div className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="max-w-48 truncate text-sm font-semibold" title={user.email}>{user.name ?? user.email}</span>
            <span className="text-xs text-muted">{user.role}</span>
          </div>
          <form action={signOutAction} className="border-l border-line pl-3">
            <button className="flex items-center gap-1.5 rounded-md px-2 py-1.5 pointer-coarse:min-h-11 text-sm font-medium text-muted hover:text-accent">
              <Icon name="signout" className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </button>
          </form>
        </div>
      </header>

      <div aria-hidden="true" data-open={open} onClick={() => setOpen(false)} className="drawer-backdrop fixed inset-x-0 bottom-0 top-[4.5rem] z-30 bg-night/50 lg:hidden" />

      <aside
        id="app-sidebar"
        ref={navRef}
        data-open={open}
        className="app-sidebar fixed bottom-0 left-0 top-[4.5rem] z-40 flex w-64 flex-col overflow-y-auto bg-night px-4 pb-5 pt-6 text-night-ink shadow-[var(--shadow-drawer)] lg:z-20 lg:shadow-none"
      >
        <nav aria-label="Main">
          <ul className="grid gap-1.5">
            {links.map((l) => {
              const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`nav-item flex h-11 items-center gap-3.5 rounded-lg px-3.5 text-sm font-medium ${active ? "bg-accent text-on-accent" : "hover:bg-night-raised hover:text-on-night"}`}
                  >
                    <Icon name={l.icon} className={`nav-icon size-[1.15rem] ${active ? "text-on-accent" : "text-night-muted"}`} />
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <p className="mt-auto border-t border-night-line px-2 pt-4 text-xs text-night-muted">© Informatics Institute of Technology</p>
      </aside>
    </>
  );
}
