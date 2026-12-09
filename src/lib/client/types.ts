import type { getView } from "@/lib/server/matches";

export type MatchView = Awaited<ReturnType<typeof getView>>;
