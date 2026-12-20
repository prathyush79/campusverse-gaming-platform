import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
type Props = { title:string; tag:string; description:string; href:string; glyph:string; tone:"violet"|"plum"; note?:string };
export function GameCard({title,tag,description,href,glyph,tone,note}:Props) {
 return <Link href={href} className={`game-card game-card-${tone} game-choice-card group !min-h-0`}>
  <span className="game-glyph" aria-hidden="true">{glyph}</span><span className="eyebrow">{tag}</span>
  <h3 className="h-display mt-3 text-3xl sm:text-4xl">{title}</h3><p className="mt-2 max-w-xs text-sm leading-relaxed text-white/70">{description}</p>
  <span className="mt-4 flex items-center justify-between gap-3 text-sm font-black"><span className="min-w-0 truncate text-xs font-bold text-muted">{note}</span><span className="inline-flex shrink-0 items-center gap-1.5 text-lavender">Play now <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"/></span></span>
 </Link>;
}