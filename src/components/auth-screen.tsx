"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AuthMode = "login" | "register";

export function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setError(null);
    setLoading(true);

    const payload = Object.fromEntries(formData.entries());
    const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Authentication failed");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(255,193,77,0.16),_transparent_32%),radial-gradient(circle_at_bottom_right,_rgba(73,101,255,0.18),_transparent_28%),linear-gradient(180deg,#07101f_0%,#0b1220_100%)] text-slate-50">
      <div className="mx-auto grid min-h-screen max-w-7xl gap-8 px-6 py-8 lg:grid-cols-[1.1fr_0.9fr] lg:px-10">
        <section className="flex flex-col justify-between rounded-[2rem] border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/30 backdrop-blur-xl">
          <div className="space-y-6">
            <span className="inline-flex rounded-full border border-amber-300/30 bg-amber-300/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-amber-200">
              Inventory command center
            </span>
            <div className="space-y-4 max-w-2xl">
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-6xl">
                Track products, stock, and movement in one place.
              </h1>
              <p className="max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                Built for a business that needs fast answers: current stock, low stock warnings,
                category breakdowns, stock movement history, CSV export, and protected access.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Auth", "JWT cookie protection"],
              ["CRUD", "Products and categories"],
              ["Live", "Polling dashboard updates"],
              ["Export", "CSV download"],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="mt-1 text-xs leading-6 text-slate-300">{copy}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex items-center justify-center">
          <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-slate-950/85 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
            <div className="mb-8 flex gap-2 rounded-full border border-white/10 bg-white/5 p-1 text-sm font-medium text-slate-300">
              {(["login", "register"] as AuthMode[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMode(item)}
                  className={`flex-1 rounded-full px-4 py-2 transition ${
                    mode === item ? "bg-amber-300 text-slate-950" : "hover:text-white"
                  }`}
                >
                  {item === "login" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>

            <form action={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <label className="block space-y-2 text-sm text-slate-200">
                  <span>Name</span>
                  <input
                    name="name"
                    required
                    minLength={2}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/20"
                    placeholder="Alex Morgan"
                  />
                </label>
              )}

              <label className="block space-y-2 text-sm text-slate-200">
                <span>Email</span>
                <input
                  name="email"
                  type="email"
                  required
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/20"
                  placeholder="admin@inventory.local"
                />
              </label>

              <label className="block space-y-2 text-sm text-slate-200">
                <span>Password</span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/20"
                  placeholder="••••••••"
                />
              </label>

              {error ? (
                <p className="rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-amber-300 px-4 py-3 font-semibold text-slate-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Working..." : mode === "login" ? "Sign in" : "Create account"}
              </button>
            </form>

            <div className="mt-6 rounded-2xl border border-cyan-300/15 bg-cyan-400/8 p-4 text-sm text-slate-300">
              Demo account: <span className="font-semibold text-white">admin@inventory.local</span> / <span className="font-semibold text-white">Admin123!</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}