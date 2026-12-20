"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { AVATARS } from "@/lib/constants";
import { Avatar } from "@/components/Avatar";

export function ProfileEditor({
  initial,
  departments,
}: {
  initial: { displayName: string; bio: string; avatar: string; departmentId: string };
  departments: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="profile-editor space-y-3">
      <div className="flex gap-2">
        <button className="btn btn-ghost flex-1" onClick={() => setOpen(!open)}>
          {open ? "Close editor" : "Edit profile"}
        </button>
        <button
          className="btn btn-danger"
          onClick={async () => {
            await api("/api/auth/logout");
            router.replace("/login");
            router.refresh();
          }}
        >
          Log out
        </button>
      </div>
      {open && (
        <form
          className="profile-edit-form card rise space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMsg(null);
            try {
              await api("/api/profile", "PATCH", f);
              setMsg({ ok: true, text: "Profile saved." });
              router.refresh();
            } catch (x) {
              setMsg({ ok: false, text: (x as Error).message });
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <p className="label">Avatar</p>
            <div className="grid grid-cols-6 gap-2">
              {AVATARS.map((a) => (
                <button type="button" key={a.id} onClick={() => setF({ ...f, avatar: a.id })} className={`grid place-items-center rounded-2xl p-1.5 ${f.avatar === a.id ? "bg-lime/20 outline-2 outline-lime" : "hover:bg-panel-2"}`} aria-label={a.id}>
                  <Avatar id={a.id} size={44} />
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Profile photo uploads aren’t allowed — choose a preset avatar.</p>
          </div>
          <div>
            <label className="label">Display name</label>
            <input className="input" value={f.displayName} maxLength={30} onChange={(e) => setF({ ...f, displayName: e.target.value })} />
          </div>
          <div>
            <label className="label">Department</label>
            <select className="input" value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}>
              <option value="">None</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Bio ({f.bio.length}/160)</label>
            <textarea className="input" value={f.bio} maxLength={160} onChange={(e) => setF({ ...f, bio: e.target.value })} />
          </div>
          {msg && <p className={`text-sm font-bold ${msg.ok ? "text-lime" : "text-ember"}`}>{msg.text}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            Save changes
          </button>
        </form>
      )}
    </div>
  );
}
