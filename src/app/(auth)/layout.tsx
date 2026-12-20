import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl items-center gap-10 px-5 py-10 md:grid-cols-2">
      <section className="hidden md:block">
        <p className="mb-4 text-sm font-black uppercase tracking-[0.3em] text-violet-200">PLAY · CONNECT · COMPETE</p>
        <h2 className="h-display text-7xl">
          YOUR PEOPLE.
          <br />
          YOUR GAMES.
          <br />
          <span className="text-lime">YOUR COMMUNITY.</span>
        </h2>
        <p className="mt-6 max-w-md text-lg text-muted">Play quick games, join conversations and keep up with what your community is doing.</p>
      </section>
      <section className="mx-auto w-full max-w-md">{children}</section>
    </main>
  );
}
