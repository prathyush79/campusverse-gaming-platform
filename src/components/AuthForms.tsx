"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { AVATARS } from "@/lib/constants";
import { Avatar } from "@/components/Avatar";

function Shell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="rise">
      <div className="mb-8">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-lime text-2xl font-black text-black">C</span>
          <span className="h-display text-2xl">FIASCO</span>
        </div>
        <h1 className="h-display text-4xl">{title}</h1>
        <p className="mt-2 text-muted">{sub}</p>
      </div>
      {children}
    </div>
  );
}

const ErrorBox = ({ msg }: { msg: string | null }) =>
  msg ? <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-semibold text-red-300">{msg}</p> : null;

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Welcome back." sub="Your campus. Your games. Your competition.">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await api("/api/auth/login", "POST", { identifier, password });
            router.replace("/");
            router.refresh();
          } catch (x) {
            setErr((x as Error).message);
            setBusy(false);
          }
        }}
      >
        <div>
          <label className="label">Email or username</label>
          <input className="input" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <ErrorBox msg={err} />
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Log in"}
        </button>
        <div className="flex justify-between text-sm">
          <Link href="/forgot" className="font-bold text-muted hover:text-lime">
            Forgot password?
          </Link>
          <Link href="/register" className="font-bold text-lime">
            Create account
          </Link>
        </div>
      </form>
    </Shell>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [f, setF] = useState({ email: "", password: "", username: "", displayName: "", avatar: "fox" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ verification: string } | null>(null);
  const [entering, setEntering] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  if (done) {
    return (
      <Shell title="You're in." sub="Account created.">
        <div className="card-forest space-y-3">
          <p>Your account is ready. You can play immediately; add optional college membership later from your profile settings.</p>
          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={entering}
            onClick={() => {
              setEntering(true);
              // Force a full document navigation so the newly-created session
              // cookie is read by the server before rendering the app.
              window.location.assign("/");
            }}
          >
            {entering ? "Entering FIASCO…" : "Enter FIASCO"}
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell title="Join the campus." sub="Create your player profile in under a minute.">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            const r = await api<{ verification: string }>("/api/auth/register", "POST", f);
            setDone(r);
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <label className="label">Pick your avatar</label>
          <div className="grid grid-cols-6 gap-2">
            {AVATARS.map((a) => (
              <button type="button" key={a.id} onClick={() => setF((p) => ({ ...p, avatar: a.id }))} className={`grid place-items-center rounded-2xl p-1.5 transition ${f.avatar === a.id ? "bg-lime/20 outline-2 outline-lime" : "hover:bg-panel-2"}`} aria-label={a.id}>
                <Avatar id={a.id} size={44} />
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Display name</label>
            <input className="input" value={f.displayName} onChange={set("displayName")} maxLength={30} required />
          </div>
          <div>
            <label className="label">Username</label>
            <input className="input" value={f.username} onChange={set("username")} maxLength={20} autoCapitalize="none" required />
          </div>
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" autoComplete="new-password" minLength={8} value={f.password} onChange={set("password")} required />
        </div>
        <ErrorBox msg={err} />
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </button>
        <p className="text-center text-sm text-muted">
          Already playing?{" "}
          <Link href="/login" className="font-bold text-lime">
            Log in
          </Link>
        </p>
      </form>
    </Shell>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<{ link?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Reset password." sub="We’ll send a reset link to your email.">
      {sent ? (
        <div className="card-forest space-y-2">
          <p>If that email has an account, a reset link is on its way.</p>
          {sent.link && (
            <p className="text-sm">
              Email delivery isn’t configured here —{" "}
              <a className="font-bold text-lime underline" href={sent.link}>
                open the reset link
              </a>
              .
            </p>
          )}
          <Link href="/login" className="btn btn-ghost w-full">
            Back to login
          </Link>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              const r = await api<{ resetLink?: string }>("/api/auth/forgot", "POST", { email });
              setSent({ link: r.resetLink });
            } catch (x) {
              setErr((x as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <ErrorBox msg={err} />
          <button className="btn btn-primary w-full" disabled={busy}>
            Send reset link
          </button>
          <Link href="/login" className="block text-center text-sm font-bold text-muted hover:text-lime">
            Back to login
          </Link>
        </form>
      )}
    </Shell>
  );
}

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  return (
    <Shell title="New password." sub="Choose a new password for your account.">
      {ok ? (
        <div className="card-forest space-y-3">
          <p>Password updated. You can log in now.</p>
          <button className="btn btn-primary w-full" onClick={() => router.replace("/login")}>
            Log in
          </button>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            try {
              await api("/api/auth/reset", "POST", { token, password });
              setOk(true);
            } catch (x) {
              setErr((x as Error).message);
            }
          }}
        >
          <div>
            <label className="label">New password</label>
            <input className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <ErrorBox msg={err} />
          <button className="btn btn-primary w-full">Update password</button>
        </form>
      )}
    </Shell>
  );
}
