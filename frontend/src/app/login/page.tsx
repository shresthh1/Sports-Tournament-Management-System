"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Trophy } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${API_URL}/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      window.localStorage.setItem("fieldhouse-token", result.token);
      window.localStorage.setItem("fieldhouse-user", JSON.stringify(result.user));
      router.push("/manage");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not connect to the API.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <a className="auth-back" href="/" onClick={(event) => { event.preventDefault(); router.push("/"); }}><ArrowLeft size={15} /> Back to overview</a>
      <div className="auth-card">
        <a className="brand auth-brand" href="/"><span className="brand-mark"><Trophy size={20} /></span><span>fieldhouse<span className="brand-period">.</span></span></a>
        <div className="auth-heading"><span className="auth-eyebrow">WELCOME TO YOUR CLUB</span><h1>{mode === "login" ? "Sign in to Fieldhouse" : "Create your account"}</h1><p>{mode === "login" ? "Your season, ready when you are." : "Join a club and start managing your team."}</p></div>
        <form className="auth-form" onSubmit={submit}>
          {mode === "register" && <label>Your name<input autoComplete="name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="Jordan Davis" /></label>}
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@club.com" /></label>
          <label>Password<div className="password-field"><input type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 10 : 1} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "At least 10 characters" : "Enter your password"} /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button button-primary auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button>
        </form>
        <div className="auth-switch">{mode === "login" ? "New to Fieldhouse?" : "Already have an account?"}<button onClick={() => { setError(""); setMode(mode === "login" ? "register" : "login"); }}> {mode === "login" ? "Create an account" : "Sign in"}</button></div>
        <p className="auth-note">{mode === "login" ? "Administrator credentials are set in backend/.env." : "New accounts start with team-manager permissions."}</p>
      </div>
      <div className="auth-footer"><span><i /> Secure sign-in</span><span>Built for every game day</span></div>
    </main>
  );
}
