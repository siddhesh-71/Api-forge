import { Zap } from "lucide-react";

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
        <Zap className="h-4 w-4" aria-hidden />
      </span>
      <span className="font-semibold tracking-tight text-slate-100">APIForge</span>
    </div>
  );
}
