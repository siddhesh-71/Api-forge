"use client";

import { useNavigate } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { LogOut, Save, Trash2 } from "lucide-react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { useAuth } from "@/context/AuthContext";
import type { ApiUser } from "@/types/apiforge";
import { AlertBox, Button, Card, Field, inputClass, PageHeader } from "@/components/ui";
import { formatBytes } from "@/lib/format";

interface SettingsPanelProps {
  user: { name: string; email: string };
  limits: {
    requestTimeoutMs: number;
    maxResponseBytes: number;
    maxBodyBytes: number;
    executionsPerMinute: number;
  };
}

export function SettingsPanel({ user, limits }: SettingsPanelProps) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [clearing, setClearing] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const updated = await apiRequest<{ user: ApiUser }>("/api/auth/me", { method: "PATCH", body: { name } });
      setUser(updated.user);
      setMessage({ tone: "success", text: "Profile updated." });
    } catch (err) {
      setMessage({ tone: "danger", text: errorInfo(err).message });
    } finally {
      setSaving(false);
    }
  }

  async function clearHistory() {
    if (!window.confirm("Clear all request history? This cannot be undone.")) return;
    setClearing(true);
    setMessage(null);
    try {
      const result = await apiRequest<{ deleted: number }>("/api/history", { method: "DELETE" });
      setMessage({ tone: "success", text: `Cleared ${result.deleted} history record(s).` });
    } catch (err) {
      setMessage({ tone: "danger", text: errorInfo(err).message });
    } finally {
      setClearing(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
    navigate("/login", { replace: true });
  }

  const limitRows = [
    { label: "Request timeout", value: `${Math.round(limits.requestTimeoutMs / 1000)} seconds` },
    { label: "Maximum response size", value: formatBytes(limits.maxResponseBytes) },
    { label: "Maximum request body", value: formatBytes(limits.maxBodyBytes) },
    { label: "Executions per minute", value: `${limits.executionsPerMinute} per account` },
    { label: "Redirects", value: "Not followed (reported as received)" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your profile and review execution limits." />

      {message && <AlertBox tone={message.tone === "success" ? "success" : "danger"}>{message.text}</AlertBox>}

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-slate-100">Profile</h2>
        <form onSubmit={saveProfile} className="mt-4 grid gap-4 md:grid-cols-2 md:items-end">
          <Field label="Display name">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </Field>
          <Field label="Email (cannot be changed)">
            <input className={`${inputClass} text-slate-500`} value={user.email} readOnly />
          </Field>
          <div className="md:col-span-2">
            <Button type="submit" variant="primary" loading={saving} disabled={!name.trim() || name.trim() === user.name}>
              <Save className="h-4 w-4" aria-hidden />
              Save profile
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-slate-100">Execution limits</h2>
        <p className="mt-1 text-sm text-slate-400">
          These limits are enforced by the server on every request sent through APIForge.
        </p>
        <dl className="mt-4 divide-y divide-slate-800">
          {limitRows.map((row) => (
            <div key={row.label} className="flex justify-between gap-4 py-2.5 text-sm">
              <dt className="text-slate-400">{row.label}</dt>
              <dd className="font-mono text-slate-200">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="border-rose-500/20 p-6">
        <h2 className="text-sm font-semibold text-rose-300">Danger zone</h2>
        <p className="mt-1 text-sm text-slate-400">Clearing history removes every execution record for your account.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="danger" onClick={clearHistory} loading={clearing}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Clear request history
          </Button>
          <Button variant="secondary" onClick={logout}>
            <LogOut className="h-4 w-4" aria-hidden />
            Log out
          </Button>
        </div>
      </Card>
    </div>
  );
}
