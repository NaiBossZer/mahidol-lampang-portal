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

## Remaining before merge

- Implement an authorized Admin MFA reset workflow without self-service factor deletion.
- Decide and implement a secure recovery method (for example, a separately enrolled backup TOTP factor or a carefully designed one-time recovery-code system).
- Audit database/RLS and every private data route for AAL2 enforcement; current middleware protects Cloudflare Admin APIs, but this is not yet a complete database-wide audit.
- Run build, typecheck, lint, and live Supabase MFA integration tests.
- Test an existing Admin account and verify a safe recovery/rollback path before production.

## Safety constraints

- No Supabase Auth SMTP, email confirmation, Site URL, redirect allow-list, or MFA dashboard settings have been changed.
- No database migration, user deletion, role change, session revocation, or factor deletion has been performed.
- No production deployment has been triggered.
- Do not remove or replace existing factors during migration.
- Do not issue an AAL1 session cookie that can reach protected APIs.
- Do not rely on browser storage, React state, or hidden UI as an MFA security boundary.
