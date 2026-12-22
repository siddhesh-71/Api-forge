import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/client/api-client";
import { SettingsPanel } from "@/components/settings/SettingsPanel";

interface LimitsInfo {
  requestTimeoutMs: number;
  maxResponseBytes: number;
  maxBodyBytes: number;
  executionsPerMinute: number;
}

const DEFAULT_LIMITS: LimitsInfo = {
  requestTimeoutMs: 15_000,
  maxResponseBytes: 1_000_000,
  maxBodyBytes: 256 * 1024,
  executionsPerMinute: 60,
};

export function SettingsPage() {
  const { user } = useAuth();
  const [limits, setLimits] = useState<LimitsInfo>(DEFAULT_LIMITS);

  useEffect(() => {
    let cancelled = false;
    apiRequest<LimitsInfo>("/api/limits")
      .then((data) => {
        if (!cancelled) setLimits(data);
      })
      .catch(() => {
        // Keep defaults if limits endpoint is unreachable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl p-6 lg:p-8">
      <SettingsPanel user={user} limits={limits} />
    </div>
  );
}
