# Signup confirmation

Deploy the `/auth/confirm` route before updating the Supabase email template. In each Supabase project, set **Authentication → URL Configuration → Site URL** to that environment's Setra origin. The live origin is `https://setra-1.vercel.app` and the staging origin is `https://setra-billing-test.vercel.app`.

In **Authentication → Email Templates → Confirm signup**, update the confirmation link while keeping the existing email copy.

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}">Confirm your Setra account</a>
```

Setra verifies the signup token on the server and starts a session in the browser that opens the link. Existing email links continue to use the original callback. Leave the password-reset template and callback in place.

After saving the template, request a fresh signup email and open it in a separate browser profile. Check that Setra opens the account. Also verify that an expired or already-used link leads to the error page without signing in.
