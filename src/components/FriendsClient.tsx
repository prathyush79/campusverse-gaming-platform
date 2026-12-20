"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { Avatar } from "@/components/Avatar";
import { ChallengeList, type ChallengeItem } from "@/components/ChallengeList";
import { CRICKET_OVERS, GAME_LABEL, TIME_CONTROLS } from "@/lib/constants";

interface Person {
  fid: string;
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  chessRating: number;
  cricketRating: number;
}

export function FriendsClient({
  verified,
  friends,
  incoming,
  outgoing,
  incomingChallenges,
  outgoingChallenges,
}: {
  verified: boolean;
  friends: Person[];
  incoming: Person[];
  outgoing: Person[];
  incomingChallenges: ChallengeItem[];
  outgoingChallenges: { id: string; game: string; toName: string }[];
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [time, setTime] = useState("10+0");
  const [overs, setOvers] = useState(2);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="friends-page space-y-7">
      {!verified && (
        <div className="card text-center">
          <p className="text-3xl">🔒</p>
          <p className="mt-2 font-extrabold">Friends & challenges need verification</p>
          <p className="text-sm text-muted">Complete the membership verification shown on your profile to add friends and send challenges.</p>
        </div>
      )}

      <form
        className="friends-add-form flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!username.trim()) return;
          run(() => api("/api/friends", "POST", { username }), "Friend request sent.").then(() => setUsername(""));
        }}
      >
        <input className="input" placeholder="Add friend by @username" value={username} onChange={(e) => setUsername(e.target.value)} disabled={!verified} autoCapitalize="none" />
        <button className="btn btn-primary" disabled={busy || !verified}>
          Add
        </button>
      </form>
      {msg && <p className={`text-sm font-bold ${msg.ok ? "text-lime" : "text-ember"}`}>{msg.text}</p>}

      {incomingChallenges.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-ember">Challenges for you</h2>
          <ChallengeList items={incomingChallenges} />
        </section>
      )}

      {incoming.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Friend requests</h2>
          <div className="space-y-2">
            {incoming.map((p) => (
              <div key={p.fid} className="card flex items-center gap-3">
                <Avatar id={p.avatar} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold">{p.displayName}</p>
                  <p className="text-sm text-muted">@{p.username}</p>
                </div>
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => api(`/api/friends/${p.fid}`, "PATCH", { action: "accept" }), "Friend added.")}>
                  Accept
                </button>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api(`/api/friends/${p.fid}`, "PATCH", { action: "decline" }), "Request declined.")}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] text-muted">Your friends ({friends.length})</h2>
          <div className="flex gap-2">
            <select className="input !min-h-9 !w-auto !py-0 text-sm" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Chess time control">
              {TIME_CONTROLS.map((t) => (
                <option key={t.id} value={t.id}>
                  Chess {t.id}
                </option>
              ))}
            </select>
            <select className="input !min-h-9 !w-auto !py-0 text-sm" value={overs} onChange={(e) => setOvers(Number(e.target.value))} aria-label="Cricket overs">
              {CRICKET_OVERS.map((o) => (
                <option key={o} value={o}>
                  Cricket {o} ov
                </option>
              ))}
            </select>
          </div>
        </div>
        {friends.length === 0 ? (
          <div className="card text-center">
            <p className="text-3xl">🤝</p>
            <p className="mt-2 font-extrabold">No friends yet</p>
            <p className="text-sm text-muted">Find people by username to connect and play together.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {friends.map((p) => (
              <div key={p.fid} className="card">
                <div className="flex items-center gap-3">
                  <Link href={`/player/${p.username}`}>
                    <Avatar id={p.avatar} size={48} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{p.displayName}</p>
                    <p className="text-sm text-muted">
                      @{p.username} · ♞ {p.chessRating} · 🏏 {p.cricketRating}
                    </p>
                  </div>
                  <button className="text-sm font-bold text-muted hover:text-danger" onClick={() => confirm(`Remove ${p.displayName}?`) && run(() => api(`/api/friends/${p.fid}`, "DELETE"), "Friend removed.")}>
                    Remove
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api("/api/challenges", "POST", { toUserId: p.id, game: "chess", config: { time } }), `Chess challenge sent to ${p.displayName}.`)}>
                    ♞ Challenge Chess
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api("/api/challenges", "POST", { toUserId: p.id, game: "cricket", config: { overs } }), `Cricket challenge sent to ${p.displayName}.`)}>
                    🏏 Challenge Cricket
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {(outgoing.length > 0 || outgoingChallenges.length > 0) && (
        <section>
          <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Sent</h2>
          <div className="space-y-2">
            {outgoing.map((p) => (
              <div key={p.fid} className="card flex items-center gap-3 !py-3">
                <Avatar id={p.avatar} size={36} />
                <p className="flex-1 truncate text-sm font-bold">Request to {p.displayName}</p>
                <button className="text-sm font-bold text-muted hover:text-danger" onClick={() => run(() => api(`/api/friends/${p.fid}`, "DELETE"), "Request cancelled.")}>
                  Cancel
                </button>
              </div>
            ))}
            {outgoingChallenges.map((c) => (
              <div key={c.id} className="card flex items-center gap-3 !py-3">
                <p className="flex-1 truncate text-sm font-bold">
                  {GAME_LABEL[c.game]} challenge to {c.toName} <span className="text-muted">· waiting</span>
                </p>
                <button className="text-sm font-bold text-muted hover:text-danger" onClick={() => run(() => api(`/api/challenges/${c.id}`, "PATCH", { action: "cancel" }), "Challenge cancelled.")}>
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
