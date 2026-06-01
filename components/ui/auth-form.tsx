"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

type AuthMode = "login" | "register";

interface AuthFormProps {
  mode: AuthMode;
  brandName?: string;
}

function LogoMark() {
  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[color:var(--primary)] text-white shadow-lg shadow-[color:var(--primary)]/20">
      <span className="text-lg font-semibold">L</span>
    </div>
  );
}

export default function AuthForm({ mode, brandName = "LexAI" }: AuthFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [name, setName] = useState("");
  const [firmName, setFirmName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const isRegister = mode === "register";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (isRegister && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            firmName: firmName.trim(),
            email: email.trim(),
            password,
          }),
        });

        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.error || "Registration failed.");
        }

        const result = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });

        if (result?.error) {
          setSuccess("Account created. Please sign in.");
          router.push("/login");
          return;
        }

        router.push("/dashboard");
        router.refresh();
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        throw new Error("Invalid email or password.");
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-[color:var(--border)] bg-[color:var(--card)]/90 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.08)] backdrop-blur-xl sm:p-8">
      {(error || success) && (
        <div className="fixed left-1/2 top-5 z-[70] w-[min(92vw,28rem)] -translate-x-1/2" role="alert" aria-live="assertive">
          <div
            className={`rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${
              error
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <div className="text-sm font-semibold">{error || success}</div>
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(201,100,66,0.18),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(156,135,245,0.12),transparent_30%)]" />
      <div className="relative z-10">
        <div className="mb-8 flex items-center gap-3">
          <LogoMark />
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-[color:var(--muted-foreground)]">{brandName}</p>
            <h1 className="text-2xl font-semibold text-[color:var(--foreground)]">
              {isRegister ? "Create your account" : "Welcome back"}
            </h1>
          </div>
        </div>

        <p className="mb-6 text-sm text-[color:var(--muted-foreground)]">
          {isRegister
            ? "Set up your firm workspace and start using the assistant right away."
            : "Sign in to continue into your workspace."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[color:var(--foreground)]">Full name</label>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  className="w-full rounded-xl border border-[color:var(--border)] bg-white/70 px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--ring)] focus:ring-2 focus:ring-[color:var(--ring)]/20"
                  placeholder="Alex Johnson"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[color:var(--foreground)]">Firm name</label>
                <input
                  value={firmName}
                  onChange={(event) => setFirmName(event.target.value)}
                  required
                  className="w-full rounded-xl border border-[color:var(--border)] bg-white/70 px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--ring)] focus:ring-2 focus:ring-[color:var(--ring)]/20"
                  placeholder="Johnson Legal Group"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[color:var(--foreground)]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="w-full rounded-xl border border-[color:var(--border)] bg-white/70 px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--ring)] focus:ring-2 focus:ring-[color:var(--ring)]/20"
              placeholder="you@firm.com"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[color:var(--foreground)]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              className="w-full rounded-xl border border-[color:var(--border)] bg-white/70 px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--ring)] focus:ring-2 focus:ring-[color:var(--ring)]/20"
              placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
            />
          </div>

          {isRegister && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[color:var(--foreground)]">Confirm password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                className="w-full rounded-xl border border-[color:var(--border)] bg-white/70 px-4 py-3 text-sm text-[color:var(--foreground)] outline-none transition focus:border-[color:var(--ring)] focus:ring-2 focus:ring-[color:var(--ring)]/20"
                placeholder="Confirm your password"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center rounded-xl bg-[color:var(--primary)] px-4 py-3 text-sm font-semibold text-[color:var(--primary-foreground)] shadow-lg shadow-[color:var(--primary)]/20 transition hover:translate-y-[-1px] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Working..." : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>

        <div className="mt-6 border-t border-[color:var(--border)] pt-5 text-sm text-[color:var(--muted-foreground)]">
          {isRegister ? (
            <p>
              Already have an account? <a href="/login" className="font-semibold text-[color:var(--primary)] hover:underline">Sign in</a>
            </p>
          ) : (
            <p>
              Need an account? <a href="/register" className="font-semibold text-[color:var(--primary)] hover:underline">Create one</a>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}