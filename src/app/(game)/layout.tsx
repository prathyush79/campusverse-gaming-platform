import type { ReactNode } from "react";
import { getCurrentGuest, getCurrentUser } from "@/lib/server/auth";

export default async function GameLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh">{children}</div>;
}
