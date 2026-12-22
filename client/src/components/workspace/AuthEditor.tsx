"use client";

import type { AuthType } from "@/types/apiforge";
import { Field, inputClass } from "@/components/ui";
import type { AuthState } from "./workspace-utils";

interface AuthEditorProps {
  value: AuthState;
  onChange: (next: AuthState) => void;
}

export function AuthEditor({ value, onChange }: AuthEditorProps) {
  return (
    <div className="max-w-xl space-y-4">
      <Field label="Authentication type">
        <select
          className={inputClass}
          value={value.type}
          onChange={(event) => onChange({ ...value, type: event.target.value as AuthType })}
          aria-label="Authentication type"
        >
          <option value="none">No Auth</option>
          <option value="bearer">Bearer Token</option>
          <option value="basic">Basic Auth</option>
        </select>
      </Field>

      {value.type === "none" && (
        <p className="text-xs text-slate-500">No Authorization header will be added to this request.</p>
      )}

      {value.type === "bearer" && (
        <Field
          label="Token"
          hint="Sent as Authorization: Bearer <token>. Used for this request only and never saved."
        >
          <input
            type="password"
            className={`${inputClass} font-mono`}
            value={value.token}
            onChange={(event) => onChange({ ...value, token: event.target.value })}
            placeholder="eyJhbGciOiJIUzI1NiIs..."
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
      )}

      {value.type === "basic" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username">
            <input
              className={inputClass}
              value={value.username}
              onChange={(event) => onChange({ ...value, username: event.target.value })}
              autoComplete="off"
            />
          </Field>
          <Field label="Password" hint="Used for this request only and never saved.">
            <input
              type="password"
              className={inputClass}
              value={value.password}
              onChange={(event) => onChange({ ...value, password: event.target.value })}
              autoComplete="new-password"
            />
          </Field>
        </div>
      )}
    </div>
  );
}
