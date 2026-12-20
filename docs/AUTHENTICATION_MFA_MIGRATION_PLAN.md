# Authentication and Mandatory TOTP Migration Plan

Status: Email OTP removed from scope; TOTP MFA remains in scope.
Branch: feat/auth-email-otp-mandatory-totp

## Confirmed requirements

- Central Admin sign-in uses the existing email and password flow.
- Email OTP is not required and must not be part of the Central Admin login flow.
- TOTP is required for Central Admin accounts and every new login, compatible with Google Authenticator and Microsoft Authenticator.
- Protected server APIs must require Supabase AAL2, not a client-side flag.
- Ordinary public users must not be able to self-register as administrators.
- Existing Activity, Survey, Admin data, roles, and access must be preserved.

## Implementation retained on this branch

- TOTP factor status, enrollment, challenge, and verification endpoints.
- Authenticator QR setup and six-digit verification screen.
- Password login routes AAL1 sessions to the TOTP verification screen.
- Cloudflare Pages middleware gates all `/api/admin/*` endpoints and denies AAL1 sessions.
- `/api/auth/me` and `/api/auth/sso-token` require AAL2 before returning Central Admin authorization or session tokens.
- New public signup and email OTP verification routes have been removed from this branch. The portal's existing activity registration and survey features are separate and remain unchanged.

## SMTP decision

- Keep Supabase's existing built-in SMTP configuration unchanged.
- Do not configure Custom SMTP, Gmail, Resend, or another external email provider for authentication OTP.
- Email OTP is not used for Central Admin authentication, so SMTP delivery is not a prerequisite for the TOTP login gate.
- Password-reset and other Supabase email features are outside this change and may still depend on Supabase email-service limitations.

## Recovery and database hardening added on this branch

- Added `docs/CENTRAL_ADMIN_MFA_RECOVERY_RUNBOOK.md`: two-device TOTP backup setup and a two-approver recovery procedure.
- Recovery uses a designated Supabase project owner/operator and the Supabase Auth Admin API to remove only the affected user's lost factor. Supabase documents that deleting a verified factor signs the user out of all active sessions.
- No self-service factor deletion, bypass code, email OTP fallback, or service-role key in the browser is provided.
- Added `20261220100000_central_admin_aal2_rls_and_rpc_hardening.sql`: a conditional restrictive AAL2 policy on every current public table and Storage objects. Only Central Admin JWT roles require AAL2; ordinary users and public flows keep their existing policies.
- High-impact Central Admin SECURITY DEFINER RPCs now check AAL2 internally. Trigger-only functions have direct client EXECUTE grants revoked.
- Added `supabase/tests/central_admin_aal2_rls.test.sql` for AAL1/AAL2 gate behavior, RLS coverage, Storage policy presence, and selected function grants.
- Added `docs/SUPABASE_RLS_SECURITY_AUDIT.md` with the live metadata baseline and remaining review items.

## Remaining before merge

- Apply the migration and run SQL regression tests on a disposable/staging Supabase database; it has not been applied to Production.
- Re-run Supabase Security Advisor after staging migration and individually review remaining SECURITY DEFINER findings.
- Review the public `cctv-snapshots` bucket with its owning application; public bucket downloads remain public regardless of RLS.
- Run build, typecheck, lint, smoke tests, and live Supabase MFA integration tests.
- Test existing Admin login without deleting or replacing its current factor.
- Verify public survey submission, activity registration, facility inspection, and manager workflows remain unaffected.

## Safety constraints

- No Supabase Auth SMTP, email confirmation, Site URL, redirect allow-list, or MFA dashboard settings have been changed.
- No database migration, user deletion, role change, session revocation, or factor deletion has been performed.
- No production deployment has been triggered.
- Do not remove or replace existing factors during migration.
- Do not issue an AAL1 session cookie that can reach protected APIs.
- Do not rely on browser storage, React state, or hidden UI as an MFA security boundary.
