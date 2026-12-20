"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Bell, CalendarDays, Check, ChevronDown, CircleAlert, Heart, MessageCircle, Plus, Send, Shield, Sparkles, Vote, X } from "lucide-react";
import { api } from "@/lib/client/api";

type CommunityData = {
  posts: Array<{ id: string; authorId: string; body: string; category: string; scope: string; username: string; avatar: string; createdAt: string; comments: Array<{ id: string; body: string; username: string; createdAt: string }>; reactions: number; reacted: boolean }>;
  polls: Array<{ id: string; question: string; options: Array<{ id: string; label: string; votes: number }>; totalVotes: number; votedOptionId: string | null; expiresAt: string | null; scope: string; username: string }>;
  confessions: Array<{ id: string; body: string; createdAt: string }>;
  events: Array<{ id: string; title: string; description: string; location: string; startsAt: string; category: string; registrations: number; limit: number | null; registered: boolean }>;
  announcements: Array<{ id: string; title: string; body: string; pinned: boolean; createdAt: string }>;
  notifications: Array<{ id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string }>;
  moderation: Array<{ id: string; body: string; createdAt: string }>;
  canModerate: boolean;
  canManageEvents: boolean;
  reports: Array<{ id: string; targetType: string; targetId: string; reason: string; createdAt: string }>;
  collegeId: string | null;
  collegeVerified: boolean;
  viewerId: string;
};

const categories = ["General", "Campus Life", "Questions", "Gaming", "Entertainment", "Discussions"];
const sections = ["Feed", "Polls", "Confessions", "Events"] as const;
type Section = (typeof sections)[number];

function timeAgo(value: string) {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

export function CommunityHub() {
  const [section, setSection] = useState<Section>("Feed");
  const [scope, setScope] = useState<"global" | "college">("global");
  const [sort, setSort] = useState<"recent" | "popular">("recent");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [postText, setPostText] = useState("");
  const [category, setCategory] = useState("General");
  const [pollQuestion, setPollQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [pollExpiry, setPollExpiry] = useState("");
  const [confessionText, setConfessionText] = useState("");
  const [eventForm, setEventForm] = useState({ title: "", description: "", location: "", startsAt: "", limit: "", category: "Campus" });
  const [announcementForm, setAnnouncementForm] = useState({ title: "", body: "", pinned: false });

  const { data, mutate: refresh, error: loadError, isLoading } = useSWR<CommunityData>(
    `/api/community?scope=${scope}&sort=${sort}`,
    (url: string) => api<CommunityData>(url, "GET"),
  );

  const submit = async (action: string, payload: Record<string, unknown>) => {
    setBusy(true); setMessage("");
    try { await api("/api/community", "POST", { action, ...payload }); await refresh(); setMessage("Done — your community is up to date."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  const notifications = data?.notifications ?? [];
  const unread = notifications.filter((item) => !item.readAt).length;
  const isCollege = scope === "college";

  return (
    <main className="community-shell mx-auto w-full max-w-6xl px-4 pb-28 pt-6 md:px-8 md:pb-12">
      <header className="community-header mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-violet-200"><Sparkles className="h-4 w-4" /> YOUR PEOPLE, YOUR SPACE</div>
          <h1 className="h-display text-balance text-3xl font-bold tracking-tight sm:text-4xl">Community</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Catch up, share something, and see what everyone is talking about.</p>
        </div>
        <div className="relative">
          <button onClick={() => setNotificationsOpen(!notificationsOpen)} className="relative flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] px-4 text-sm transition hover:bg-white/[0.08]" aria-label={`Notifications, ${unread} unread`} aria-expanded={notificationsOpen}>
            <Bell className="h-4 w-4" /><span className="hidden sm:inline">Notifications</span>{unread > 0 && <span className="rounded-full bg-violet-300 px-1.5 text-xs font-semibold text-black">{unread}</span>}
          </button>
          {notificationsOpen && <div className="absolute right-0 z-20 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-card p-3 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between px-2 py-1"><h2 className="font-semibold">Notifications</h2><button onClick={() => submit("read-all", {})} className="text-xs text-violet-300 hover:underline">Mark all read</button></div>
            {notifications.length ? notifications.slice(0, 8).map((item) => <button key={item.id} onClick={() => submit("read-notification", { id: item.id })} className={`mt-1 block w-full rounded-xl p-3 text-left ${item.readAt ? "" : "bg-violet-300/10"}`}><span className="block text-sm font-medium">{item.title}</span><span className="mt-1 block text-xs text-muted-foreground">{item.body}</span></button>) : <p className="p-4 text-sm text-muted-foreground">You&apos;re all caught up.</p>}
          </div>}
        </div>
      </header>

      {data?.announcements?.length ? <section aria-label="Community announcements" className="mb-6 grid gap-3 sm:grid-cols-2">
        {data.announcements.slice(0, 2).map((announcement) => <article key={announcement.id} className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.08] p-4 backdrop-blur-md">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-violet-200"><Sparkles className="h-3.5 w-3.5" />{announcement.pinned ? "Featured update" : "Community update"}</div><h2 className="font-semibold">{announcement.title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{announcement.body}</p>
        </article>)}
      </section> : null}

      <div className="community-scope mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-white/10 bg-white/[0.035] p-1" role="group" aria-label="Choose community">
          <button onClick={() => setScope("global")} className={`rounded-lg px-4 py-2 text-sm transition ${!isCollege ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"}`}>Global</button>
          <button onClick={() => data?.collegeVerified && setScope("college")} disabled={!data?.collegeVerified} title={data?.collegeVerified ? "College community" : "Verify college membership to participate"} className={`rounded-lg px-4 py-2 text-sm transition ${isCollege ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"} disabled:cursor-not-allowed disabled:opacity-40`}>My college</button>
        </div>
        {!data?.collegeVerified && <span className="text-xs text-muted-foreground">College spaces are for verified members.</span>}
      </div>

      <nav className="community-tabs mb-6 flex gap-1 overflow-x-auto border-b border-white/10" aria-label="Community sections">
        {sections.map((item) => <button key={item} onClick={() => setSection(item)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition ${section === item ? "border-violet-400 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{item}</button>)}
      </nav>

      {isLoading && <div role="status" aria-live="polite" className="mx-auto max-w-3xl space-y-3 py-8"><div className="h-5 w-40 animate-pulse rounded bg-white/10" /><div className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/[0.035]" /><div className="h-36 animate-pulse rounded-2xl border border-white/10 bg-white/[0.035]" /><p className="text-center text-xs text-muted-foreground">Loading your community…</p></div>}
      {loadError && !isLoading && <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-center"><h2 className="font-semibold">Community is taking a moment</h2><p className="mt-2 text-sm text-muted-foreground">We couldn&apos;t load the latest activity. Check your connection and try again.</p><button onClick={() => refresh()} className="mt-4 rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-violet-950">Try again</button></div>}
      {!isLoading && !loadError && section === "Feed" && <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <section className="community-composer rounded-2xl border border-white/10 bg-white/[0.045] p-4 shadow-lg shadow-black/5 backdrop-blur-xl sm:p-5">
            <label className="sr-only" htmlFor="community-post">Start a discussion</label><textarea id="community-post" maxLength={1500} value={postText} onChange={(event) => setPostText(event.target.value)} placeholder="Share something with the community…" className="min-h-24 w-full resize-y rounded-xl border border-white/10 bg-black/10 p-3 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/70 focus:border-violet-300/50" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><label className="sr-only" htmlFor="post-category">Category</label><select id="post-category" value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg border border-white/10 bg-background px-3 py-2 text-xs">{categories.map((item) => <option key={item}>{item}</option>)}</select><span className="self-center text-xs text-muted-foreground">{postText.length}/1500</span></div><button disabled={busy || postText.trim().length < 1} onClick={() => { submit("create-post", { body: postText.trim(), category, scope }); setPostText(""); }} className="inline-flex items-center gap-2 rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-violet-950 transition hover:bg-violet-200 disabled:opacity-50"><Send className="h-4 w-4" />Post</button></div>
          </section>
          <div className="flex items-center justify-between"><h2 className="font-semibold">Latest posts</h2><label className="flex items-center gap-2 text-xs text-muted-foreground">Sort <select value={sort} onChange={(event) => setSort(event.target.value as "recent" | "popular")} className="rounded-lg border border-white/10 bg-background px-2 py-1.5 text-foreground"><option value="recent">Recent</option><option value="popular">Popular</option></select></label></div>
          {data?.posts.map((post) => <article key={post.id} className="community-post rounded-2xl border border-white/[0.08] bg-white/[0.035] p-4 backdrop-blur-xl sm:p-5">
            <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="community-avatar grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-400/15 text-lg" aria-hidden="true">{post.avatar}</div><div><Link href={`/player/${encodeURIComponent(post.username)}`} className="text-sm font-semibold transition hover:text-violet-200">{post.username}</Link><p className="text-xs text-muted-foreground">{post.category} · {timeAgo(post.createdAt)} · {post.scope === "global" ? "Global" : "College"}</p></div></div>{post.authorId === data?.viewerId && <button aria-label="Delete your post" title="Delete post" onClick={() => submit("delete-post", { id: post.id })} className="rounded-lg p-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">Delete</button>}<button aria-label="Report post" title="Report post" onClick={() => submit("report", { targetType: "post", targetId: post.id, reason: "Inappropriate content" })} className="rounded-lg p-2 text-muted-foreground hover:bg-white/5 hover:text-foreground"><CircleAlert className="h-4 w-4" /></button></div>
            <p className="community-post-body mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed">{post.body}</p>
            <div className="mt-4 flex items-center gap-4 border-t border-white/[0.07] pt-3"><button onClick={() => submit("react", { postId: post.id })} aria-pressed={post.reacted} className={`inline-flex items-center gap-1.5 text-xs transition ${post.reacted ? "text-rose-300" : "text-muted-foreground hover:text-rose-200"}`}><Heart className={`h-4 w-4 ${post.reacted ? "fill-current" : ""}`} />{post.reactions}</button><span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><MessageCircle className="h-4 w-4" />{post.comments.length} replies</span><button onClick={() => { const text = window.prompt("Add a thoughtful reply"); if (text?.trim()) submit("comment", { postId: post.id, body: text.trim() }); }} className="ml-auto text-xs text-violet-300 hover:text-violet-200">Reply</button></div>
            {post.comments.slice(0, 3).map((comment) => <div key={comment.id} className="ml-4 mt-3 border-l border-violet-300/25 pl-3"><p className="text-xs font-medium">{comment.username} <span className="font-normal text-muted-foreground">· {timeAgo(comment.createdAt)}</span></p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{comment.body}</p></div>)}
          </article>)}
          {!data?.posts.length && <EmptyState title="A little room to start" body="No posts yet. Share the first update and get things going." />}
        </div>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-violet-300/15 bg-violet-300/[0.06] p-4"><h2 className="font-semibold">The pulse</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">What&apos;s everyone thinking about? Vote in a quick community poll.</p>{data?.polls.slice(0, 2).map((poll) => <div key={poll.id} className="mt-4 rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-sm font-medium">{poll.question}</p><button onClick={() => setSection("Polls")} className="mt-2 text-xs text-violet-200 hover:underline">{poll.totalVotes} votes · Join poll</button></div>)}</section>
          <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4 text-violet-300" />Coming up next</h2>{data?.events.slice(0, 2).map((event) => <div key={event.id} className="mt-4 border-t border-white/10 pt-3"><p className="text-sm font-medium">{event.title}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(event.startsAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p></div>)}{!data?.events.length && <p className="mt-3 text-sm text-muted-foreground">No events announced yet.</p>}</section>
        </aside>
      </div>}

      {!isLoading && !loadError && section === "Polls" && <section className="mx-auto max-w-3xl space-y-4">
        <details className="group rounded-2xl border border-violet-300/20 bg-violet-300/[0.055] p-4 backdrop-blur-xl"><summary className="flex cursor-pointer list-none items-center gap-2 font-semibold"><Plus className="h-4 w-4 text-violet-300" />Create a poll <ChevronDown className="ml-auto h-4 w-4 transition group-open:rotate-180" /></summary><div className="mt-4 space-y-3"><label className="sr-only" htmlFor="poll-question">Poll question</label><input id="poll-question" maxLength={220} value={pollQuestion} onChange={(event) => setPollQuestion(event.target.value)} placeholder="Ask your community a question…" className="w-full rounded-xl border border-white/10 bg-black/10 p-3 text-sm outline-none focus:border-violet-300/50" />{options.map((option, index) => <div key={index} className="flex gap-2"><label className="sr-only" htmlFor={`poll-option-${index}`}>Option {index + 1}</label><input id={`poll-option-${index}`} maxLength={100} value={option} onChange={(event) => setOptions(options.map((current, i) => i === index ? event.target.value : current))} placeholder={`Option ${index + 1}`} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/10 px-3 py-2 text-sm outline-none" />{options.length > 2 && <button aria-label="Remove option" onClick={() => setOptions(options.filter((_, i) => i !== index))} className="p-2 text-muted-foreground"><X className="h-4 w-4" /></button>}</div>)}{options.length < 6 && <button onClick={() => setOptions([...options, ""])} className="text-xs text-violet-300">+ Add option</button>}<label className="block text-xs text-muted-foreground">Poll closes <input type="datetime-local" value={pollExpiry} onChange={(event) => setPollExpiry(event.target.value)} className="ml-2 rounded-lg border border-white/10 bg-background p-2 text-foreground" /></label><button disabled={busy || !pollQuestion.trim() || options.some((item) => !item.trim())} onClick={() => { submit("create-poll", { question: pollQuestion.trim(), options: options.map((item) => item.trim()), expiresAt: pollExpiry || null, scope }); setPollQuestion(""); setOptions(["", ""]); }} className="rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-violet-950 disabled:opacity-50">Publish poll</button></div></details>
        {data?.polls.map((poll) => <article key={poll.id} className="community-content-card rounded-2xl border border-white/[0.08] bg-white/[0.035] p-5 backdrop-blur-xl"><div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-xs text-violet-200"><Link href={`/player/${encodeURIComponent(poll.username)}`} className="hover:text-white">{poll.username}</Link> · {poll.scope === "global" ? "Global" : "College"}</p><h2 className="mt-1 text-lg font-semibold">{poll.question}</h2></div><Vote className="h-5 w-5 shrink-0 text-violet-300" /></div><div className="space-y-2">{poll.options.map((option) => { const percent = poll.totalVotes ? Math.round(option.votes * 100 / poll.totalVotes) : 0; return <button key={option.id} disabled={Boolean(poll.votedOptionId) || (!!poll.expiresAt && new Date(poll.expiresAt) < new Date())} onClick={() => submit("vote", { pollId: poll.id, optionId: option.id })} className="relative w-full overflow-hidden rounded-xl border border-white/10 px-3 py-3 text-left text-sm disabled:cursor-default"><span className="absolute inset-y-0 left-0 bg-violet-400/15 transition-all" style={{ width: `${poll.votedOptionId ? percent : 0}%` }} /><span className="relative flex items-center justify-between gap-3"><span>{option.label}</span><span className="text-xs text-muted-foreground">{poll.votedOptionId ? `${percent}% · ${option.votes}` : "Vote"}</span></span></button>; })}</div><p className="mt-3 text-xs text-muted-foreground">{poll.totalVotes} votes{poll.expiresAt ? ` · Closes ${new Date(poll.expiresAt).toLocaleString()}` : " · No expiry"}</p></article>)}
        {!data?.polls.length && <EmptyState title="Ask the room" body="There are no polls in this community yet. Create one and get the conversation going." />}
      </section>}

      {!isLoading && !loadError && section === "Confessions" && <section className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.055] p-5"><div className="flex items-center gap-2 font-semibold"><Shield className="h-4 w-4 text-violet-300" />Anonymous to the community. Accountable to moderators.</div><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Submissions are reviewed before publication. Please don&apos;t include identifying details, accusations, harassment, threats or personal information. Your identity is private and only available to authorized moderation staff.</p><label className="sr-only" htmlFor="confession">Write a confession</label><textarea id="confession" maxLength={1000} value={confessionText} onChange={(event) => setConfessionText(event.target.value)} placeholder="Write something you&apos;d like to share…" className="mt-4 min-h-28 w-full rounded-xl border border-white/10 bg-black/10 p-3 text-sm leading-relaxed outline-none focus:border-violet-300/50" /><div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">{confessionText.length}/1000 · Goes to moderation first</span><button disabled={busy || confessionText.trim().length < 10} onClick={() => { submit("submit-confession", { body: confessionText.trim(), scope }); setConfessionText(""); }} className="rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-violet-950 disabled:opacity-50">Submit privately</button></div></div>
        {data?.confessions.map((confession) => <article key={confession.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-5"><p className="whitespace-pre-wrap text-sm leading-relaxed">{confession.body}</p><div className="mt-3 flex items-center justify-between text-xs text-muted-foreground"><span>Anonymous · {timeAgo(confession.createdAt)}</span><button onClick={() => submit("report", { targetType: "confession", targetId: confession.id, reason: "Inappropriate content" })} className="hover:text-foreground">Report</button></div></article>)}
        {!data?.confessions.length && <EmptyState title="No published confessions" body="Approved submissions will appear here without identifying information." />}
      </section>}

      {!isLoading && !loadError && section === "Events" && <section className="mx-auto max-w-4xl space-y-4">
        {data?.canManageEvents && <details className="group rounded-2xl border border-violet-300/20 bg-violet-300/[0.05] p-4"><summary className="flex cursor-pointer list-none items-center gap-2 font-semibold"><Plus className="h-4 w-4 text-violet-300" />Publish an event <ChevronDown className="ml-auto h-4 w-4 transition group-open:rotate-180" /></summary><div className="mt-4 grid gap-3 sm:grid-cols-2"><input aria-label="Event title" placeholder="Event title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="rounded-lg border border-white/10 bg-black/10 p-3 text-sm" /><select aria-label="Event category" value={eventForm.category} onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })} className="rounded-lg border border-white/10 bg-background p-3 text-sm"><option>Campus</option><option>Gaming tournament</option><option>Entertainment</option></select><input aria-label="Location" placeholder="Location" value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} className="rounded-lg border border-white/10 bg-black/10 p-3 text-sm" /><input aria-label="Start date and time" type="datetime-local" value={eventForm.startsAt} onChange={(e) => setEventForm({ ...eventForm, startsAt: e.target.value })} className="rounded-lg border border-white/10 bg-background p-3 text-sm" /><input aria-label="Registration limit" type="number" min="1" placeholder="Registration limit (optional)" value={eventForm.limit} onChange={(e) => setEventForm({ ...eventForm, limit: e.target.value })} className="rounded-lg border border-white/10 bg-black/10 p-3 text-sm" /><textarea aria-label="Event description" placeholder="Details for students" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} className="min-h-20 rounded-lg border border-white/10 bg-black/10 p-3 text-sm sm:col-span-2" /><button onClick={() => submit("create-event", { ...eventForm, scope })} disabled={busy || !eventForm.title || !eventForm.startsAt} className="rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-violet-950 disabled:opacity-50 sm:col-span-2">Publish event</button></div></details>}
        {data?.canManageEvents && <details className="group rounded-2xl border border-violet-300/20 bg-violet-300/[0.045] p-4"><summary className="flex cursor-pointer list-none items-center gap-2 font-semibold"><Plus className="h-4 w-4 text-violet-300" />Publish an announcement <ChevronDown className="ml-auto h-4 w-4 transition group-open:rotate-180" /></summary><div className="mt-4 grid gap-3 sm:grid-cols-2"><input aria-label="Announcement title" maxLength={120} placeholder="Announcement title" value={announcementForm.title} onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })} className="rounded-lg border border-white/10 bg-black/10 p-3 text-sm" /><textarea aria-label="Announcement message" maxLength={1000} placeholder="Message for the community" value={announcementForm.body} onChange={(e) => setAnnouncementForm({ ...announcementForm, body: e.target.value })} className="min-h-20 rounded-lg border border-white/10 bg-black/10 p-3 text-sm sm:col-span-2" /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={announcementForm.pinned} onChange={(e) => setAnnouncementForm({ ...announcementForm, pinned: e.target.checked })} />Feature prominently</label><button disabled={busy || !announcementForm.title.trim() || !announcementForm.body.trim()} onClick={() => { submit("create-announcement", { ...announcementForm, scope }); setAnnouncementForm({ title: "", body: "", pinned: false }); }} className="rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-violet-950 disabled:opacity-50">Publish notice</button></div></details>}
        {data?.events.map((event) => <article key={event.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-5 sm:flex-row sm:items-center"><div className="min-w-0"><div className="flex items-center gap-2 text-xs font-medium text-violet-200"><CalendarDays className="h-3.5 w-3.5" />{event.category}</div><h2 className="mt-2 text-lg font-semibold">{event.title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{event.description}</p><p className="mt-3 text-xs text-muted-foreground">{new Date(event.startsAt).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })} · {event.location} · {event.registrations}{event.limit ? `/${event.limit}` : ""} registered</p></div>{data?.canManageEvents && <div className="flex shrink-0 gap-2"><button onClick={() => { const title = window.prompt("Event title", event.title); if (!title) return; const description = window.prompt("Event details", event.description); if (!description) return; const location = window.prompt("Location", event.location); if (!location) return; const startsAt = window.prompt("Start date and time (YYYY-MM-DDTHH:mm)", new Date(event.startsAt).toISOString().slice(0, 16)); if (!startsAt) return; const limit = window.prompt("Registration limit (blank for unlimited)", event.limit ? String(event.limit) : ""); submit("edit-event", { eventId: event.id, title, description, location, startsAt, limit }); }} className="rounded-lg border border-white/15 px-3 py-2 text-xs">Edit</button><button onClick={() => { if (window.confirm("Cancel this event? Registered students will be notified.")) submit("cancel-event", { eventId: event.id }); }} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-amber-200">Cancel</button></div>}<button onClick={() => submit(event.registered ? "cancel-registration" : "register-event", { eventId: event.id })} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition ${event.registered ? "border border-white/15 text-muted-foreground hover:text-foreground" : "bg-violet-300 text-violet-950 hover:bg-violet-200"}`}><span className="inline-flex items-center gap-2">{event.registered && <Check className="h-4 w-4" />}{event.registered ? "Registered" : "Register"}</span></button></article>)}
        {!data?.events.length && <EmptyState title="The calendar is clear" body="Community events and tournaments will appear here when they are announced." />}
      </section>}
      {data?.canModerate && data.moderation.length > 0 && <section className="mx-auto mt-8 max-w-4xl rounded-2xl border border-amber-300/20 bg-amber-300/[0.045] p-4"><h2 className="font-semibold">Moderation queue <span className="ml-2 rounded-full bg-amber-300/15 px-2 py-0.5 text-xs text-amber-200">{data.moderation.length}</span></h2><div className="mt-3 space-y-3">{data.moderation.map((item) => <article key={item.id} className="rounded-xl border border-white/10 p-3"><p className="text-sm leading-relaxed">{item.body}</p><div className="mt-3 flex gap-2"><button onClick={() => submit("moderate-confession", { id: item.id, decision: "approve" })} className="rounded-lg bg-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-950">Approve</button><button onClick={() => submit("moderate-confession", { id: item.id, decision: "reject" })} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs">Reject</button></div></article>)}</div></section>}
      {data?.canModerate && data.reports.length > 0 && <section className="mx-auto mt-4 max-w-4xl rounded-2xl border border-amber-300/20 bg-amber-300/[0.045] p-4"><h2 className="font-semibold">Open reports <span className="ml-2 rounded-full bg-amber-300/15 px-2 py-0.5 text-xs text-amber-200">{data.reports.length}</span></h2><div className="mt-3 space-y-3">{data.reports.map((report) => <article key={report.id} className="rounded-xl border border-white/10 p-3"><p className="text-sm">{report.targetType} · {report.reason}</p><div className="mt-3 flex gap-2"><button onClick={() => submit("moderate-report", { id: report.id, decision: "remove" })} className="rounded-lg bg-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-950">Remove content</button><button onClick={() => submit("moderate-report", { id: report.id, decision: "dismiss" })} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs">Dismiss</button></div></article>)}</div></section>}
      {message && <p role="status" className="fixed bottom-24 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-white/10 bg-card px-4 py-3 text-sm shadow-xl md:bottom-6">{message}</p>}
    </main>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center"><h3 className="font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p></div>;
}
