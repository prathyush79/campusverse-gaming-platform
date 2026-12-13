"use client";

import Link from "next/link";
import useSWR from "swr";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { api } from "@/lib/client/api";

type PreviewData = { posts: Array<{ id: string; body: string; username: string; category: string; reactions: number; comments: Array<unknown> }>; polls: Array<{ id: string; question: string; totalVotes: number }> };

export function CommunityPreview() {
  const { data } = useSWR<PreviewData>("/api/community?scope=global&sort=recent", (url: string) => api<PreviewData>(url, "GET"));
  const posts = data?.posts ?? [];
  const polls = data?.polls ?? [];

  return <section className="community-preview"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Connect</p><h2 className="h-display mt-2 text-3xl">What&apos;s happening in the community</h2><p className="mt-2 max-w-xl text-sm text-white/60">Real conversations, polls and events from the FIASCO community.</p></div><Link href="/community" className="btn btn-ghost btn-sm">Open community <ArrowUpRight className="h-4 w-4" /></Link></div>{posts.length || polls.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2">{posts.slice(0, 2).map((post) => <article key={post.id} className="community-tile"><div className="flex items-center gap-2 text-xs font-bold text-lavender"><MessageCircle className="h-4 w-4" />{post.username} · {post.category}</div><p className="mt-3 line-clamp-3 text-sm leading-relaxed text-white/80">{post.body}</p><p className="mt-4 text-xs text-muted">{post.reactions} reactions · {post.comments.length} replies</p></article>)}{polls.slice(0, 2 - Math.min(posts.length, 2)).map((poll) => <article key={poll.id} className="community-tile"><p className="text-xs font-bold text-lavender">COMMUNITY POLL</p><p className="mt-3 text-sm font-semibold">{poll.question}</p><p className="mt-4 text-xs text-muted">{poll.totalVotes} votes · Join the conversation</p></article>)}</div> : <div className="mt-5 rounded-2xl border border-white/10 bg-black/10 p-5"><p className="text-sm text-white/70">The community feed is ready when you are.</p><Link href="/community" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-lavender">Start a conversation <ArrowUpRight className="h-4 w-4" /></Link></div>}</section>;
}
