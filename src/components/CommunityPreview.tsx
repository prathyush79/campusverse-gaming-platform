"use client";

import Link from "next/link";
import useSWR from "swr";
import { ArrowUpRight, CalendarDays, MessageSquareText } from "lucide-react";
import { api } from "@/lib/client/api";

type CommunityPreviewData = {
  posts: Array<{ id: string; body: string; category: string; username: string; createdAt: string; reactions: number; comments: Array<{ id: string }> }>;
  events: Array<{ id: string; title: string; location: string; startsAt: string; category: string; registrations: number }>;
};

function timeLabel(value: string) {
  return new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function CommunityPreview() {
  const { data, isLoading } = useSWR<CommunityPreviewData>(
    "/api/community?scope=global&sort=popular",
    (url: string) => api<CommunityPreviewData>(url, "GET"),
  );

  return (
    <section aria-labelledby="community-highlights-title" className="grid gap-4 lg:grid-cols-2">
      <article className="glass-panel">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">THE CONVERSATION</p>
            <h2 id="community-highlights-title" className="mt-1 text-xl font-bold">Trending discussions</h2>
          </div>
          <MessageSquareText className="h-5 w-5 text-violet" aria-hidden="true" />
        </div>
        {data?.posts.length ? <div className="divide-y divide-white/10">
          {data.posts.slice(0, 2).map((post) => <Link key={post.id} href="/community" className="block py-3 first:pt-0 last:pb-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet">
            <p className="text-xs font-medium text-muted">{post.category} · @{post.username}</p>
            <p className="mt-1 line-clamp-2 text-sm leading-relaxed">{post.body}</p>
            <p className="mt-2 text-xs text-muted">{post.reactions} likes · {post.comments.length} replies</p>
          </Link>)}
        </div> : <p className="text-sm leading-relaxed text-muted">{isLoading ? "Loading public conversations…" : "No public discussions yet. Be the first to start one."}</p>}
        <Link href="/community" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-violet hover:underline">Explore community <ArrowUpRight className="h-4 w-4" /></Link>
      </article>

      <article className="glass-panel">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">ON THE CALENDAR</p>
            <h2 className="mt-1 text-xl font-bold">Upcoming events</h2>
          </div>
          <CalendarDays className="h-5 w-5 text-ember" aria-hidden="true" />
        </div>
        {data?.events.length ? <div className="divide-y divide-white/10">
          {data.events.slice(0, 2).map((event) => <Link key={event.id} href="/events" className="block py-3 first:pt-0 last:pb-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet">
            <p className="text-xs font-medium text-ember">{event.category} · {timeLabel(event.startsAt)}</p>
            <p className="mt-1 text-sm font-semibold">{event.title}</p>
            <p className="mt-1 text-xs text-muted">{event.location} · {event.registrations} registered</p>
          </Link>)}
        </div> : <p className="text-sm leading-relaxed text-muted">{isLoading ? "Loading events…" : "No upcoming events have been announced."}</p>}
        <Link href="/events" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ember hover:underline">Browse events <ArrowUpRight className="h-4 w-4" /></Link>
      </article>
    </section>
  );
}
