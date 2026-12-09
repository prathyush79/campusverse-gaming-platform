import type { Metadata } from "next";
import { MatchClient } from "@/components/MatchClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Match" };

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MatchClient id={id} />;
}
