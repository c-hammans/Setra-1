"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { usePremiumAccess } from "@/lib/premium/use-premium-access";
import { createClient } from "@/lib/supabase/client";
import {coachPortal} from "@/lib/navigation/more-destinations";

export default function CoachApplicationPage() {
  const { user } = useAuth();
  const { access, loading } = usePremiumAccess();
  const [status, setStatus] = useState<"loading" | "ready" | "pending" | "error">("loading");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    let current = true;
    void (async () => {
      try {
        const { data, error } = await createClient()
          .from("coach_access_requests").select("user_id").eq("user_id", user.id).maybeSingle();
        if (error) throw error;
        if (current) setStatus(data ? "pending" : "ready");
      } catch {
        if (current) setStatus("error");
      }
    })();
    return () => { current = false; };
  }, [user]);

  async function submit() {
    setSubmitting(true);
    setMessage("");
    try {
      const { error } = await createClient().rpc("request_coach_access");
      if (error) throw error;
      setStatus("pending");
    } catch {
      setMessage("Your request couldn’t be sent. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const approved = access.roles.includes("coach");
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">SETRA COACHING</span>
        <h1>{approved ? "Your Coach Portal is ready" : "Apply to coach"}</h1>
        {approved ? <Link href={coachPortal}>Open Coach Portal</Link> :
          <>
            <p>Use this Setra login for your personal diary and coaching. Coaching access is reviewed during the beta.</p>
            {(loading || status === "loading") && <p role="status">Checking coaching access…</p>}
            {!loading && status === "ready" && <button className="primary-button" disabled={submitting} onClick={() => void submit()}>{submitting ? "Sending…" : "Send coaching request"}</button>}
            {!loading && status === "pending" && <p role="status">Your request is awaiting approval. You can keep using your diary while you wait.</p>}
            {!loading && status === "error" && <p role="status">Coaching requests are unavailable right now.</p>}
            {message && <p role="status">{message}</p>}
          </>}
        <nav className="auth-information-links" aria-label="Setra"><Link href="/?tab=today">Back to Today</Link></nav>
      </section>
    </main>
  );
}
