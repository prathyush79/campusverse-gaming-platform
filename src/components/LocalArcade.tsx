"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, RotateCcw, Volume2, VolumeX } from "lucide-react";

type Props = { game: "ludo" | "carrom" };
export function LocalArcade({ game }: Props) {
  const [sound,setSound]=useState(true);
  const [turn,setTurn]=useState(0);
  const [roll,setRoll]=useState<number|null>(null);
  const [positions,setPositions]=useState([0,0]);
  const [shots,setShots]=useState(5);
  const [score,setScore]=useState(0);
  const [power,setPower]=useState(55);
  const [angle,setAngle]=useState(0);
  const [message,setMessage]=useState(game==="ludo"?"Roll a 6 to bring your token into play.":"Set your angle and power, then take your shot.");
  const [round,setRound]=useState(1);
  const playSound=()=>{if(!sound)return;try{const C=window.AudioContext||((window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext);if(!C)return;const c=new C();const o=c.createOscillator();const g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=game==="ludo"?520:360;g.gain.setValueAtTime(.08,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.12);o.start();o.stop(c.currentTime+.12);}catch{}};
  const reset=()=>{setTurn(0);setRoll(null);setPositions([0,0]);setShots(5);setScore(0);setPower(55);setAngle(0);setRound(r=>r+1);setMessage(game==="ludo"?"Roll a 6 to bring your token into play.":"Set your angle and power, then take your shot.");};
  const dice=()=>{const n=1+Math.floor(Math.random()*6);setRoll(n);playSound();if(n===6||positions[turn]>0){setPositions(p=>p.map((v,i)=>i===turn?Math.min(30,v+n):v));setMessage(n===6?"Six! Your token moves.":`You rolled ${n}. Token advanced.`);}else setMessage("You need a 6 to leave the yard.");setTurn(t=>1-t);};
  const strike=()=>{if(shots<=0)return;const pocket=Math.random()<(power/100)*.58;const gained=pocket?10+Math.floor(Math.random()*16):0;setScore(s=>s+gained);setShots(s=>s-1);playSound();setMessage(pocket?`Pocketed! +${gained} points.`:"No pocket. Adjust your angle and try again.");};
  const winner=positions.some(p=>p>=30);
  return <div className="mx-auto max-w-3xl space-y-5 rise pb-8">
    <div className="flex items-center justify-between"><Link href="/play" className="inline-flex items-center gap-2 text-sm font-bold text-white/65 hover:text-white"><ArrowLeft className="h-4 w-4"/> Games</Link><button onClick={()=>setSound(s=>!s)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5" aria-label={sound?"Mute sound":"Enable sound"}>{sound?<Volume2 className="h-4 w-4"/>:<VolumeX className="h-4 w-4"/>}</button></div>
    <header className="rounded-3xl border border-violet/25 bg-[radial-gradient(ellipse_at_90%_0%,rgba(151,91,255,.25),transparent_48%),#171221] p-5 sm:p-7"><p className="eyebrow">FIASCO LOCAL ARCADE · ROUND {round}</p><h1 className="h-display mt-2 text-4xl">{game==="ludo"?"LUDO":"CARROM"}</h1><p className="mt-2 text-sm text-white/60">{game==="ludo"?"A quick pass-and-play token race.":"A quick carrom-style pocket challenge."}</p></header>
    {game==="ludo"?<div className="space-y-4 rounded-3xl border border-white/10 bg-white/[.035] p-4 sm:p-6">
      <div className="grid grid-cols-2 gap-3">{positions.map((p,i)=><div key={i} className={`rounded-2xl border p-4 ${turn===i?"border-violet/60 bg-violet/10":"border-white/10 bg-black/10"}`}><p className="text-xs font-black uppercase tracking-widest text-white/55">Player {i+1}</p><p className="mt-1 text-2xl font-black">{p===0?"Yard":`${p}/30`}</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet to-lime" style={{width:`${p/30*100}%`}}/></div></div>)}</div>
      <div className="rounded-2xl border border-white/10 bg-black/20 p-6 text-center"><p className="text-xs font-bold uppercase tracking-[.2em] text-white/45">Last roll</p><div className="my-3 text-7xl font-black text-lavender">{roll??"—"}</div><p className="text-sm text-white/65">{winner?"Race complete!":`Player ${turn+1}'s turn`}</p><p className="mt-2 text-sm text-white/55">{winner?"First token to 30 wins.":message}</p></div>
      <button onClick={dice} disabled={winner} className="btn btn-primary w-full">{winner?"Game complete":"Roll the dice"}</button><p className="text-center text-xs text-white/35">Local mini-mode · First player to reach 30 wins.</p>
    </div>:<div className="space-y-4 rounded-3xl border border-white/10 bg-white/[.035] p-4 sm:p-6">
      <div className="grid grid-cols-2 gap-3"><div className="rounded-2xl border border-white/10 bg-black/10 p-4"><p className="text-xs font-bold uppercase tracking-widest text-white/45">Score</p><p className="mt-1 text-3xl font-black text-lavender">{score}</p></div><div className="rounded-2xl border border-white/10 bg-black/10 p-4"><p className="text-xs font-bold uppercase tracking-widest text-white/45">Shots left</p><p className="mt-1 text-3xl font-black">{shots}</p></div></div>
      <div className="relative mx-auto aspect-square w-full max-w-[390px] overflow-hidden rounded-full border-[10px] border-[#8a5737] bg-[#d8ad76] shadow-[inset_0_0_0_5px_#f1d4a4,0_20px_50px_rgba(0,0,0,.3)]"><div className="absolute inset-[13%] rounded-full border-2 border-[#7c4d31]/60"/><div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7c4d31]/60"/>{Array.from({length:8},(_,i)=><span key={i} className="absolute h-5 w-5 rounded-full border border-black/30 shadow-md" style={{left:`${50+Math.cos(i*Math.PI/4)*25}%`,top:`${50+Math.sin(i*Math.PI/4)*25}%`,background:i%2?"#2a2430":"#f6eee0"}}/>)}<span className="absolute left-1/2 top-[14%] h-7 w-7 -translate-x-1/2 rounded-full border-2 border-[#5b351f] bg-[#cf3b57] shadow-lg"/><span className="absolute bottom-[15%] left-1/2 h-9 w-9 -translate-x-1/2 rounded-full border-4 border-[#c9a3ff] bg-[#34234c] shadow-lg"/></div>
      <div className="space-y-3"><label className="flex items-center justify-between text-sm font-bold">Aim <span className="text-lavender">{angle}°</span></label><input type="range" min="-45" max="45" value={angle} onChange={e=>setAngle(Number(e.target.value))} className="w-full accent-violet"/><label className="flex items-center justify-between text-sm font-bold">Power <span className="text-lavender">{power}%</span></label><input type="range" min="10" max="100" value={power} onChange={e=>setPower(Number(e.target.value))} className="w-full accent-violet"/></div>
      <p className="rounded-xl bg-black/20 p-3 text-center text-sm text-white/65">{message}</p><button onClick={strike} disabled={shots===0} className="btn btn-primary w-full">{shots===0?"Round finished":"Strike"}</button>
    </div>}
    <button onClick={reset} className="btn btn-ghost w-full"><RotateCcw className="h-4 w-4"/> Restart round</button>
  </div>;
}
