"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PixelArrow } from "./pixel-arrow";

type LoginError = { message: string; invalid: boolean };
class LoginRequestError extends Error {
  constructor(message: string, readonly invalid: boolean) { super(message); }
}

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LoginError | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => {
    const request = requestRef.current;
    requestRef.current = null;
    request?.abort();
  }, []);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => { if (sent) codeRef.current?.focus(); }, [sent]);
  async function authenticate(sending: boolean) {
    if (requestRef.current || (sending && cooldown > 0)) return;
    const request = new AbortController();
    requestRef.current = request;
    // The server bounds email delivery at 15s; allow time for its response too.
    const timeout = setTimeout(() => request.abort(), 30_000);
    const fallback = sending ? "Could not send your code. Please try again." : "Could not verify your code. Please try again.";
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(sending ? "/api/auth/email-otp/send-verification-otp" : "/api/auth/sign-in/email-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sending ? { email, type: "sign-in" } : { email, otp: code }),
        signal: request.signal,
      });
      const body = await response.json().catch(() => null);
      if (request.signal.aborted) throw request.signal.reason;
      if (requestRef.current !== request) return;
      if (!response.ok || body?.success !== true) {
        if (sending && response.status === 429) {
          const retryAfter = Number(response.headers.get("Retry-After"));
          setCooldown(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 60);
        }
        const invalid = response.status === 400 && ["invalid_input", "invalid_code"].includes(body?.error?.code);
        throw new LoginRequestError(body?.error?.message ?? fallback, invalid);
      }
      if (sending) {
        setSent(true);
        setCode("");
        setCooldown(60);
      } else {
        await queryClient.cancelQueries();
        queryClient.clear();
        sessionStorage.removeItem("mastery-user");
        const channel = new BroadcastChannel("mastery-session");
        channel.postMessage("changed");
        channel.close();
        window.location.replace("/");
      }
    } catch (err) {
      if (requestRef.current !== request) return;
      setError({
        message: request.signal.aborted
          ? "The request took too long. Check your connection and try again."
          : err instanceof LoginRequestError ? err.message : "Could not connect. Please try again.",
        invalid: err instanceof LoginRequestError && err.invalid,
      });
    } finally {
      clearTimeout(timeout);
      if (requestRef.current === request) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    await authenticate(!sent);
  }
  return <form onSubmit={submit} className="login-form" aria-busy={busy}>
    {sent ? <>
      <p id="code-help" className="login-description text-[var(--muted)]">Check <strong className="break-all">{email.trim().toLowerCase()}</strong> for your code. It expires in five minutes.</p>
      <label className="ui mt-6 block text-sm font-bold" htmlFor="login-code">Login code</label>
      <input ref={codeRef} id="login-code" className="field mt-2 login-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, "")); setError(null); }} disabled={busy} aria-invalid={error?.invalid || undefined} aria-describedby={error ? "code-help login-error" : "code-help"} />
    </> : <>
      <label className="ui login-email-label" htmlFor="login-email"><svg aria-hidden="true" viewBox="0 0 24 18" width="26" height="20" fill="none" shapeRendering="crispEdges"><path d="M1 1h22v16H1z" stroke="currentColor"/><path fill="currentColor" d="M2 2h2v2H2zm2 2h3v2H4zm3 2h3v2H7zm3 2h4v2h-4zm4-2h3v2h-3zm3-2h3v2h-3zm3-2h2v2h-2zM2 14h2v2H2zm2-2h3v2H4zm3-2h2v2H7zm13 4h2v2h-2zm-3-2h3v2h-3zm-2-2h2v2h-2z"/></svg>Email address</label>
      <input ref={emailRef} id="login-email" className="field mt-2" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); setError(null); }} disabled={busy} aria-invalid={error?.invalid || undefined} aria-describedby={error ? "login-error" : undefined} />
    </>}
    {error ? <p id="login-error" role="alert" className="ui mt-4 text-sm text-[var(--accent-dark)]">{error.message}</p> : null}
    <button type="submit" className="button-primary mt-4 w-full" disabled={busy || (!sent && cooldown > 0)}>
      <span>{busy ? (sent ? "Signing in…" : "Sending code…") : sent ? "Sign in" : cooldown ? `Try again in ${cooldown}s` : "Email me a code"}</span>
      <PixelArrow className="login-submit-arrow" />
    </button>
    {sent ? <div className="login-recovery ui">
      <button type="button" className="button-secondary" disabled={busy || cooldown > 0} onClick={() => void authenticate(true)}>{cooldown ? `Resend in ${cooldown}s` : "Resend code"}</button>
      <button type="button" className="button-tertiary" disabled={busy} onClick={() => { setSent(false); setCode(""); setError(null); setCooldown(0); setTimeout(() => emailRef.current?.focus(), 0); }}>Change email</button>
    </div> : null}
  </form>;
}
