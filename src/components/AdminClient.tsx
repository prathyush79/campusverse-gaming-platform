"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { timeAgo } from "@/lib/constants";

export function AdminClient({
  isPlatformAdmin,
  pending,
  colleges,
}: {
  isPlatformAdmin: boolean;
  pending: { id: string; username: string; displayName: string; email: string; college: string; createdAt: string }[];
  colleges: { id: string; name: string; domains: string[]; members: number }[];
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", domains: "", departments: "" });
  const [dept, setDept] = useState({ collegeId: "", name: "" });

  async function run(body: Record<string, unknown>, ok: string) {
    setMsg(null);
    try {
      await api("/api/admin", "POST", body);
      setMsg(ok);
      router.refresh();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <div className="space-y-7">
      {msg && <p className="text-sm font-bold text-lime">{msg}</p>}
      <section>
        <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Pending verification ({pending.length})</h2>
        {pending.length === 0 ? (
          <div className="card text-sm text-muted">No students are waiting for approval.</div>
        ) : (
          <div className="space-y-2">
            {pending.map((p) => (
              <div key={p.id} className="card flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold">
                    {p.displayName} <span className="text-muted">@{p.username}</span>
                  </p>
                  <p className="truncate text-sm text-muted">
                    {p.email} · {p.college} · {timeAgo(p.createdAt)}
                  </p>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => run({ action: "approve", userId: p.id }, `${p.displayName} approved.`)}>
                  Approve
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => run({ action: "reject", userId: p.id }, `${p.displayName} declined.`)}>
                  Decline
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {isPlatformAdmin && (
        <>
          <section>
            <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Colleges</h2>
            <div className="space-y-2">
              {colleges.map((c) => (
                <div key={c.id} className="card">
                  <p className="font-extrabold">{c.name}</p>
                  <p className="text-sm text-muted">
                    {c.members} members · {c.domains.length ? c.domains.map((d) => `@${d}`).join(", ") : "admin approval only"}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="card space-y-3">
            <h2 className="label">Add a college</h2>
            <input className="input" placeholder="College name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <input className="input" placeholder="Email domains (comma separated, optional)" value={f.domains} onChange={(e) => setF({ ...f, domains: e.target.value })} />
            <input className="input" placeholder="Departments (comma separated)" value={f.departments} onChange={(e) => setF({ ...f, departments: e.target.value })} />
            <button className="btn btn-primary w-full" onClick={() => run({ action: "addCollege", ...f }, "College added.").then(() => setF({ name: "", domains: "", departments: "" }))}>
              Add college
            </button>
          </section>

          <section className="card space-y-3">
            <h2 className="label">Add a department</h2>
            <select className="input" value={dept.collegeId} onChange={(e) => setDept({ ...dept, collegeId: e.target.value })}>
              <option value="">Select college</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input className="input" placeholder="Department name" value={dept.name} onChange={(e) => setDept({ ...dept, name: e.target.value })} />
            <button className="btn btn-ghost w-full" onClick={() => run({ action: "addDepartment", ...dept }, "Department added.").then(() => setDept({ ...dept, name: "" }))}>
              Add department
            </button>
          </section>
        </>
      )}
    </div>
  );
}
