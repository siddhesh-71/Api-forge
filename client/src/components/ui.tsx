import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { METHOD_TEXT_CLASS, type Tone } from "@/lib/format";
import type { HttpMethod } from "@/types/apiforge";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-emerald-500 text-slate-950 hover:bg-emerald-400",
  secondary: "border border-slate-700 bg-slate-800/70 text-slate-100 hover:bg-slate-700/80",
  ghost: "text-slate-300 hover:bg-slate-800 hover:text-white",
  danger: "border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra = ""): string {
  return [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition",
    "disabled:cursor-not-allowed disabled:opacity-60",
    SIZE_CLASSES[size],
    VARIANT_CLASSES[variant],
    extra,
  ].join(" ");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({ variant, size, loading = false, className = "", disabled, children, type = "button", ...props }: ButtonProps) {
  return (
    <button {...props} type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)}>
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const inputClass =
  "h-9 w-full rounded-md border border-slate-700/80 bg-slate-950/70 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/20";

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs text-rose-400">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-xl border border-slate-800 bg-slate-900/50 ${className}`}>{children}</div>;
}

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "border-slate-700 bg-slate-800 text-slate-300",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  info: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  danger: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

export function Badge({ tone = "neutral", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function MethodBadge({ method, className = "" }: { method: HttpMethod; className?: string }) {
  return <span className={`font-mono text-xs font-semibold ${METHOD_TEXT_CLASS[method]} ${className}`}>{method}</span>;
}

/** Coloured chip per HTTP method, used as a distinct visual indicator in request lists. */
export const METHOD_CHIP_CLASS: Record<HttpMethod, string> = {
  GET: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  POST: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  PUT: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  PATCH: "border-violet-500/40 bg-violet-500/10 text-violet-300",
  DELETE: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

export function MethodChip({ method, className = "" }: { method: HttpMethod; className?: string }) {
  return (
    <span
      className={`inline-flex w-[4.25rem] shrink-0 items-center justify-center rounded border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${METHOD_CHIP_CLASS[method]} ${className}`}
    >
      {method}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400">
        {icon}
      </div>
      <div>
        <p className="font-medium text-slate-200">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-50">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AlertBox({ tone = "danger", children }: { tone?: "danger" | "info" | "success"; children: ReactNode }) {
  const classes = {
    danger: "border-rose-500/30 bg-rose-500/5 text-rose-200",
    info: "border-sky-500/30 bg-sky-500/5 text-sky-200",
    success: "border-emerald-500/30 bg-emerald-500/5 text-emerald-200",
  };
  return <div className={`rounded-lg border px-3 py-2 text-sm ${classes[tone]}`}>{children}</div>;
}
