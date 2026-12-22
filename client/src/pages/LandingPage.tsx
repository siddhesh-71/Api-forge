import { Link } from "react-router-dom";
import {
  ArrowRight,
  Boxes,
  Clock,
  Code2,
  Globe,
  History,
  KeyRound,
  Lock,
  Send,
  Shield,
  Zap,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonClass } from "@/components/ui";

const FEATURES = [
  {
    icon: Send,
    title: "Real HTTP execution",
    body: "Requests go to the actual target API. APIForge displays the status, headers and body the server really returned.",
  },
  {
    icon: Code2,
    title: "Full request builder",
    body: "GET, POST, PUT, PATCH and DELETE with query parameters, custom headers and JSON bodies validated before sending.",
  },
  {
    icon: KeyRound,
    title: "Authentication modes",
    body: "No auth, Bearer tokens or Basic auth. Credentials are used for one request and never saved.",
  },
  {
    icon: Boxes,
    title: "Collections",
    body: "Organize saved requests by project. Open one to reload its exact configuration in a single click.",
  },
  {
    icon: History,
    title: "Execution history",
    body: "Search, filter and re-run past attempts. History stores safe metadata only.",
  },
  {
    icon: Shield,
    title: "Built-in SSRF protection",
    body: "Private, loopback, link-local and cloud metadata destinations are blocked at connect time, not just by string checks.",
  },
];

const STEPS = [
  { title: "Create your workspace", body: "Register with an email and password. Passwords are hashed with bcrypt." },
  { title: "Build a request", body: "Pick a method, enter the URL, then add parameters, headers, auth or a JSON body." },
  { title: "Send and inspect", body: "The backend runs the request against the real API and returns status, timing, size and body." },
  { title: "Save and reuse", body: "Store the request in a collection, then reopen and re-send it whenever you need it." },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#070b14] text-slate-200">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" aria-label="APIForge home">
            <Brand />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex" aria-label="Landing">
            <a href="#features" className="hover:text-slate-100">Features</a>
            <a href="#how-it-works" className="hover:text-slate-100">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className={buttonClass("ghost", "sm")}>
              Log in
            </Link>
            <Link to="/register" className={buttonClass("primary", "sm")}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),_transparent_55%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Zap className="h-3.5 w-3.5" aria-hidden />
              API testing workspace for developers
            </span>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-50 sm:text-5xl">
              Test real APIs.
              <br />
              <span className="text-emerald-400">Keep what works.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400">
              APIForge is a lightweight API client. Build HTTP requests, send them through a secure Express &amp; Node.js
              backend, inspect the actual response, and save reusable requests into MongoDB collections with a full history.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={buttonClass("primary", "md", "h-11 px-5")}>
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link to="/login" className={buttonClass("secondary", "md", "h-11 px-5")}>
                Log in to your workspace
              </Link>
            </div>
            <p className="mt-4 text-xs text-slate-500">No simulated responses. Every result comes from the target API.</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0b1020] shadow-2xl shadow-black/50" aria-label="Product preview">
            <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
              <span className="ml-3 text-xs text-slate-500">Workspace preview</span>
            </div>
            <div className="space-y-4 p-5 font-mono text-xs">
              <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950 px-3 py-2.5">
                <span className="font-semibold text-emerald-400">GET</span>
                <span className="truncate text-slate-300">https://jsonplaceholder.typicode.com/users?id=1</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-slate-400">
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">200 OK</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden />Time 145 ms</span>
                <span>Size 1.2 KB</span>
              </div>
              <pre className="overflow-hidden rounded-md border border-slate-800 bg-slate-950 p-4 leading-relaxed text-slate-300">
{`[
  {
    "id": 1,
    "name": "Leanne Graham",
    "email": "Sincere@april.biz"
  }
]`}
              </pre>
              <p className="text-[11px] text-slate-600">Illustrative layout. Values shown in the app come from the live request.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="border-t border-slate-800/80 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-50">Everything you need to debug an endpoint</h2>
            <p className="mt-3 text-slate-400">
              A focused set of features for developers who test APIs daily. No plugins, no scripting engine, no surprises.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                    <Icon className="h-4 w-4" aria-hidden />
                  </div>
                  <h3 className="mt-4 font-medium text-slate-100">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-slate-800/80 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">How it works</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <div key={step.title} className="rounded-xl border border-slate-800 bg-slate-900/30 p-5">
                <span className="font-mono text-xs text-emerald-400">0{index + 1}</span>
                <h3 className="mt-2 font-medium text-slate-100">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-400">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-10 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2">
            <Globe className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
            <span>APIForge — MERN Stack API Testing Workspace</span>
          </div>
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-slate-500" aria-hidden />
            <span>Credentials are never persisted</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
