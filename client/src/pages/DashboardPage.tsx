import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, Boxes, CheckCircle2, Clock, Layers, LoaderCircle, Zap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import type { DashboardStats } from "@/types/apiforge";
import { AlertBox, Badge, buttonClass, Card, EmptyState, MethodBadge, PageHeader } from "@/components/ui";
import { formatDateTime, OUTCOME_LABELS, OUTCOME_TONES, statusTone } from "@/lib/format";

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<DashboardStats>("/api/dashboard/stats")
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorInfo(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-6xl p-6 lg:p-8">
        <AlertBox>{error}</AlertBox>
      </div>
    );
  }

  if (!stats || !user) {
    return (
      <div className="mx-auto flex max-w-6xl items-center gap-2 p-8 text-sm text-slate-400">
        <LoaderCircle className="h-4 w-4 animate-spin text-emerald-400" aria-hidden />
        Loading dashboard...
      </div>
    );
  }

  const firstName = user.name.split(" ")[0];
  const statCards = [
    { label: "Saved requests", value: stats.totals.savedRequests, icon: Layers, hint: "Stored in your collections" },
    { label: "Collections", value: stats.totals.collections, icon: Boxes, hint: "Your organized folders" },
    { label: "Request attempts", value: stats.totals.historyAttempts, icon: Activity, hint: "Real executions recorded" },
    {
      label: "Success rate",
      value: stats.successRate === null ? "—" : `${stats.successRate}%`,
      icon: CheckCircle2,
      hint:
        stats.averageResponseTimeMs === null
          ? "No executions yet"
          : `Avg. response ${stats.averageResponseTimeMs} ms`,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 lg:p-8">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Live overview of your saved requests, collections and execution history."
        actions={
          <Link to="/workspace" className={buttonClass("primary")}>
            <Zap className="h-4 w-4" aria-hidden />
            Open workspace
          </Link>
        }
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Statistics">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{card.label}</p>
                <Icon className="h-4 w-4 text-slate-500" aria-hidden />
              </div>
              <p className="mt-3 text-3xl font-semibold tabular-nums text-slate-50">{card.value}</p>
              <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
            </Card>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-200">Recent activity</h2>
            <Link to="/history" className="text-xs font-medium text-emerald-400 hover:text-emerald-300">
              View full history
            </Link>
          </div>
          {stats.recentActivity.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" aria-hidden />}
              title="No requests executed yet"
              description="Each request you send from the workspace is recorded here with its real status and timing."
              action={
                <Link to="/workspace" className={buttonClass("secondary", "sm")}>
                  Send your first request
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-800/80">
              {stats.recentActivity.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 px-5 py-3">
                  <MethodBadge method={entry.method} className="w-16 shrink-0" />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-300" title={entry.url}>
                    {entry.url}
                  </span>
                  {entry.statusCode !== null ? (
                    <Badge tone={statusTone(entry.statusCode)}>{entry.statusCode}</Badge>
                  ) : (
                    <Badge tone={OUTCOME_TONES[entry.outcome]}>{OUTCOME_LABELS[entry.outcome]}</Badge>
                  )}
                  <span className="hidden w-16 text-right font-mono text-xs text-slate-500 sm:block">
                    {entry.responseTime !== null ? `${entry.responseTime} ms` : "—"}
                  </span>
                  <span className="hidden w-36 text-right text-xs text-slate-500 md:block">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="border-b border-slate-800 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-200">Recent collections</h2>
          </div>
          {stats.recentCollections.length === 0 ? (
            <EmptyState
              icon={<Boxes className="h-5 w-5" aria-hidden />}
              title="No collections yet"
              description="Group related endpoints into collections for quick reuse."
              action={
                <Link to="/collections" className={buttonClass("secondary", "sm")}>
                  Create a collection
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-800/80">
              {stats.recentCollections.map((collection) => (
                <li key={collection.id}>
                  <Link
                    to="/collections"
                    className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-800/40"
                  >
                    <Boxes className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-slate-200">{collection.name}</span>
                      <span className="block text-xs text-slate-500">
                        {collection.requestCount} saved {collection.requestCount === 1 ? "request" : "requests"}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-600" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-2 border-t border-slate-800 px-5 py-3 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            Stats are computed from your stored records.
          </div>
        </Card>
      </div>
    </div>
  );
}
