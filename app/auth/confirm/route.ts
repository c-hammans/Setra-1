import { createClient } from "@/lib/supabase/server";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  // Send at most the origin, never the URL carrying the token. This also
  // preserves the Origin header on the browser's form submission.
  "Referrer-Policy": "strict-origin",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

function signupToken(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9_-]{32,256}$/i.test(value);
}

export function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  // A mail security scanner may open an email link before the recipient.
  // Only a submitted form should consume the single-use token.
  const content = signupToken(tokenHash)
    ? `<h1>Confirm your Setra account</h1>
      <p>Confirm your email address to sign in on this browser.</p>
      <form method="post" action="/auth/confirm">
        <input type="hidden" name="token_hash" value="${tokenHash}">
        <button type="submit">Confirm and sign in</button>
      </form>`
    : url.searchParams.get("status") === "unavailable"
      ? `<h1>Confirmation is temporarily unavailable</h1>
        <p>Try opening the link from your email again in a moment.</p><a href="/">Return to Setra</a>`
      : `<h1>This confirmation link can’t be used</h1>
        <p>It may have expired or already been used. If your email is confirmed, sign in with your password. Otherwise, request a new confirmation email.</p>
        <a href="/">Return to Setra</a>`;
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Confirm email | Setra</title>
    <style>
      body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#f5f4f0;color:#15201c;font:1rem/1.55 system-ui,sans-serif}
      main{width:min(100%,26rem)} h1{line-height:1.15} button,a{color:#15201c}
      button{min-height:44px;padding:10px 18px;border:1px solid #15201c;border-radius:9px;background:#fff;font:inherit;font-weight:650;cursor:pointer}
    </style></head><body><main>${content}</main></body></html>`,
  { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const fetchSite = request.headers.get("sec-fetch-site");
  // The browser knows its origin even if a reverse proxy rewrites request.url.
  // Older browsers without Fetch Metadata must send a matching Origin instead.
  if (fetchSite ? fetchSite !== "same-origin" : request.headers.get("origin") !== url.origin) {
    return new Response(null, { status: 403, headers });
  }
  let tokenHash: FormDataEntryValue | null;
  try {
    tokenHash = (await request.formData()).get("token_hash");
  } catch {
    return confirmRedirect("/auth/confirm?status=invalid");
  }
  if (!signupToken(tokenHash)) return confirmRedirect("/auth/confirm?status=invalid");
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (!error && data.session) return confirmRedirect("/");
    const status = !error || error.status === 429 || (error.status ?? 0) >= 500 ? "unavailable" : "invalid";
    return confirmRedirect(`/auth/confirm?status=${status}`);
  } catch {
    return confirmRedirect("/auth/confirm?status=unavailable");
  }
}

function confirmRedirect(path: string) {
  return new Response(null, { status: 303, headers: { ...headers, Location: path } });
}
