"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";

export function VerificationBanner({ status, method, college }: { status: string; method: string | null; college: string | null }) {
  const router = useRouter();
  const [link, setLink] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ verifyLink?: string }>("/api/verification", "POST", { action });
      if (r.verifyLink) setLink(r.verifyLink);
      setMsg(action === "resend" ? "Verification email sent." : "Request sent to your college administrator.");
      router.refresh();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rise mb-5 rounded-2xl border border-ember/40 bg-ember/10 p-4">
      <p className="font-extrabold text-ember">
        {status === "pending" ? "Waiting for approval" : status === "rejected" ? "Verification declined" : "Verify your student status"}
      </p>
      <p className="mt-1 text-sm text-white/75">
        {status === "pending"
          ? `A ${college ?? "college"} administrator will review your account. Until then you can play the computer and practice modes.`
          : status === "rejected"
            ? "An administrator declined your request. Contact your college admin."
            : `Confirm via your institution email${method === "email" ? " (check your inbox)" : ""} or ask an administrator. Quick Match, friends, rooms and college rankings unlock after verification.`}
      </p>
      {link && (
        <p className="mt-2 text-sm">
          Email delivery isn’t configured on this deployment —{" "}
          <a className="font-bold text-lime underline" href={link}>
            open your verification link
          </a>
          .
        </p>
      )}
      {msg && <p className="mt-2 text-sm font-bold text-lime">{msg}</p>}
      {status !== "pending" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {status === "unverified" && (
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run("resend")}>
              Resend email link
            </button>
          )}
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run("request_admin")}>
            Request admin approval
          </button>
        </div>
      )}
    </div>
  );
}
