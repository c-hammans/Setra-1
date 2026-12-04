# Signup confirmation

Deploy the `/auth/confirm` route before updating the Supabase email template. Staging is the **Setra Billing Test** Supabase project and its **Authentication → URL Configuration → Site URL** should be `https://setra-billing-test.vercel.app`. Keep the existing password-reset callback allowlist entries. Do not change the live project's settings while testing staging.

In **Authentication → Emails → Confirm sign up**, update the confirmation link while keeping the existing email copy. Hosted Supabase requires custom SMTP to edit the template. If the dashboard shows **Set up custom SMTP to edit templates**, [configure SMTP](https://supabase.com/docs/guides/auth/auth-smtp) on the staging project first. Changing only the Site URL does not replace the default `{{ .ConfirmationURL }}` flow.

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}">Confirm your Setra account</a>
```

Opening this link renders a confirmation button without spending the token on a link preview or email scanner. **Confirm and sign in** verifies the signup token on the server and starts a session in that browser, even if the account was created in a different one. Existing emails keep their original link and cannot be rewritten. Leave the password-reset template and callback in place.

After saving the template, create a fresh staging account in Browser A. Open the new email in Browser B (a different browser or a clean profile with no Setra cookies), click **Confirm and sign in**, and verify that Setra opens onboarding or the diary without asking for the password. Open the same email in a third, clean profile and verify that it cannot sign in. For expiry, hold a second unused link until the staging token expiry elapses, then confirm it in a clean profile; do not reduce expiry for the whole project just to test. Record only outcomes, not the email links or tokens.

For a local regression run, start the app on `127.0.0.1:3141` with `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3141`, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3142` and a dummy publishable key. Run `SETRA_E2E_SIGNUP=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3141 pnpm exec playwright test tests/browser/signup-confirmation.spec.ts --workers 1`. The test runs a disposable Auth stub on port 3142; it does not send email or change a hosted project.
