import { AVATARS } from "@/lib/constants";

export function Avatar({ id, size = 40, className = "" }: { id?: string | null; size?: number; className?: string }) {
  const a = AVATARS.find((x) => x.id === id);
  if (!id || !a) {
    return (
      <span
        className={`inline-grid shrink-0 select-none place-items-center rounded-full bg-panel-2 ring-2 ring-white/10 ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.5 }}
      >
        🤖
      </span>
    );
  }
  return (
    <span
      className={`inline-grid shrink-0 select-none place-items-center rounded-full ring-2 ring-white/10 ${className}`}
      style={{ width: size, height: size, background: a.bg, fontSize: size * 0.54 }}
      aria-hidden
    >
      {a.emoji}
    </span>
  );
}

export function ComputerAvatar({ size = 40 }: { size?: number }) {
  return (
    <span
      className="inline-grid shrink-0 select-none place-items-center rounded-full bg-violet/30 ring-2 ring-violet/40"
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      🤖
    </span>
  );
}
