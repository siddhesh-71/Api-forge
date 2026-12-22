"use client";

import { Link, useNavigate } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { apiRequest, errorInfo } from "@/lib/client/api-client";
import { useAuth } from "@/context/AuthContext";
import type { ApiUser } from "@/types/apiforge";
import { Brand } from "@/components/brand";
import { AlertBox, Button, Field, inputClass } from "@/components/ui";

interface AuthFormProps {
  mode: "login" | "register";
  nextPath?: string;
}

export function AuthForm({ mode, nextPath = "/dashboard" }: AuthFormProps) {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validateForm(): string | null {
    if (isRegister) {
      const trimmedName = name.trim();
      if (!trimmedName) return "Name is required.";
      if (trimmedName.length > 80) return "Name must be 80 characters or fewer.";
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) return "Enter a valid email address.";
    if (!password) return "Password is required.";
    if (isRegister && password.length < 8) return "Password must be at least 8 characters.";
    if (password.length > 72) return "Password must be 72 characters or fewer.";
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await apiRequest<{ user: ApiUser }>(isRegister ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        body: isRegister ? { name, email, password } : { email, password },
      });
      setUser(result.user);
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(errorInfo(err).message);
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.08),_transparent_60%)] px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Link to="/" aria-label="APIForge home">
            <Brand />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-7 shadow-2xl shadow-black/40">
          <h1 className="text-lg font-semibold text-slate-50">
            {isRegister ? "Create your workspace" : "Welcome back"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {isRegister ? "Save requests, organize collections and track your history." : "Log in to continue testing."}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {isRegister && (
              <Field label="Name">
                <input
                  className={inputClass}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  required
                />
              </Field>
            )}
            <Field label="Email">
              <input
                className={inputClass}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Password" hint={isRegister ? "At least 8 characters." : undefined}>
              <input
                className={inputClass}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? "new-password" : "current-password"}
                required
                minLength={isRegister ? 8 : undefined}
              />
            </Field>

            {error && <AlertBox>{error}</AlertBox>}

            <Button type="submit" variant="primary" loading={submitting} className="h-10 w-full">
              {isRegister ? "Create account" : "Log in"}
              {!submitting && <ArrowRight className="h-4 w-4" aria-hidden />}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          {isRegister ? "Already have an account? " : "New to APIForge? "}
          <Link
            to={isRegister ? "/login" : "/register"}
            className="font-medium text-emerald-400 hover:text-emerald-300"
          >
            {isRegister ? "Log in" : "Create an account"}
          </Link>
        </p>
      </div>
    </main>
  );
}
