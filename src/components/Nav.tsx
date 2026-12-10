"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/client/api";

const ICONS: Record<string, string> = {
  games:
    "M6 12h4m-2-2v4M15 13h.01M18 11h.01M17.3 5H6.7a4 4 0 0 0-3.9 3.2l-1.4 6.5A3 3 0 0 0 4.3 18a3 3 0 0 0 2.1-.9L8 15.5h8l1.6 1.6a3 3 0 0 0 2.1.9 3 3 0 0 0 2.9-3.3l-1.4-6.5A4 4 0 0 0 17.3 5z",
  leaderboard:
    "M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1.2 1.2C7.8 18.7 7 20.2 7 22M14 14.7V17c0 .6.5 1 1.2 1.2 1 .5 1.8 2 1.8 3.8M18 2H6v7a6 6 0 0 0 12 0V2Z",
  friends: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  history: "M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20",
  profile: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  admin: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
};

const ITEMS = [
  { href: "/", label: "Games", icon: "games" },
  { href: "/leaderboard", label: "Ranks", icon: "leaderboard" },
  { href: "/friends", label: "Friends", icon: "friends", badge: true },
  { href: "/history", label: "History", icon: "history" },
  { href: "/profile", label: "Profile", icon: "profile" },
];

function Icon({ name, active }: { name: string; active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? "#b8ff3d" : "currentColor"} strokeWidth={active ? 2.4 : 2} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" || path.startsWith("/play") : path.startsWith(href));

export function BottomNav({ badge, admin }: { badge: number; admin: boolean }) {
  const path = usePathname();
  const items = admin ? [...ITEMS, { href: "/admin", label: "Admin", icon: "admin" }] : ITEMS;
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/95 backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-xl">
        {items.map((i) => {
          const on = isActive(path, i.href);
          return (
            <li key={i.href} className="flex-1">
              <Link href={i.href} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold ${on ? "text-lime" : "text-muted"}`}>
                <Icon name={i.icon} active={on} />
                {i.label}
                {i.badge && badge > 0 && (
                  <span className="absolute right-[26%] top-2 grid h-4 min-w-4 place-items-center rounded-full bg-ember px-1 text-[10px] font-black text-black">{badge}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ badge, admin }: { badge: number; admin: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const items = admin ? [...ITEMS, { href: "/admin", label: "Admin", icon: "admin" }] : ITEMS;
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-panel p-5 md:flex">
      <Link href="/" className="mb-8 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime text-xl font-black text-black">C</span>
        <span className="h-display text-xl">CAMPUSVERSE</span>
      </Link>
      <ul className="flex flex-1 flex-col gap-1">
        {items.map((i) => {
          const on = isActive(path, i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 font-bold transition ${on ? "bg-forest text-lime" : "text-muted hover:bg-panel-2 hover:text-white"}`}>
                <Icon name={i.icon} active={on} />
                {i.label === "Ranks" ? "Leaderboard" : i.label}
                {"badge" in i && i.badge && badge > 0 && <span className="ml-auto rounded-full bg-ember px-2 text-xs font-black text-black">{badge}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <button
        className="btn btn-ghost btn-sm"
        onClick={async () => {
          await api("/api/auth/logout");
          router.replace("/login");
          router.refresh();
        }}
      >
        Log out
      </button>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-muted">Your campus. Your games. Your competition.</p>
    </aside>
  );
}
