# Authentication and Mandatory TOTP Migration Plan

Status: Phase 1 audit completed; implementation has not started.
Branch: feat/auth-email-otp-mandatory-totp

## Confirmed requirements

- Public registration with email and password.
- Email verification by Supabase Auth email OTP (6 digits).
- TOTP is the only primary second factor; compatible with Google Authenticator and Microsoft Authenticator.
- TOTP is mandatory for every account and every new login.
- Protected server APIs must require Supabase AAL2, not a client-side flag.
- Recovery and administrative MFA reset must be audited and must not expose TOTP secrets.
- New registrations must never receive an administrator role automatically.
- Existing Activity, Survey, and Admin data and access must be preserved.

## Existing implementation findings

Inspected on main:

- `functions/api/auth/login.ts` calls Supabase `/auth/v1/token?grant_type=password` and immediately issues both access and refresh tokens as HttpOnly cookies. It does not check MFA assurance or create a challenge.
- `functions/api/auth/me.ts` validates the access token with `/auth/v1/user` and checks `app_metadata.role`; it does not check the JWT AAL claim or require AAL2.
- `functions/api/auth/refresh.ts` refreshes the session and issues cookies without checking or preserving an MFA gate.
- `functions/api/auth/_shared.ts` defines the cookie/session helpers and obtains the Supabase user. It currently does not expose an AAL enforcement helper.
- `functions/api/admin/_cms.ts` and `functions/api/admin/users.ts` authorize admin role/permissions using the user token, but the inspected authorization paths do not enforce AAL2.
- `src/pages/admin/LoginPage.tsx` calls login and then `/api/auth/me` directly; there is no TOTP challenge screen.
- `src/components/AdminGuard.tsx` trusts the result of `/api/auth/me` for admin route gating and refreshes sessions after 401. The server-side guard therefore needs to enforce AAL2.
- The inspected `package.json` does not include `@supabase/supabase-js`; current auth endpoints call Supabase Auth REST endpoints directly.

## Architecture decision required during implementation

The existing UI is a Central Admin login, and `/api/auth/me` rejects users without an allowed admin role. The requested registration flow creates ordinary `User` accounts. These are different access surfaces. Implement registration as a separate public account flow and do not make ordinary users eligible for Central Admin routes. Existing Admin role assignment must remain controlled by trusted server-side administration.

## Safe implementation sequence

1. Add a server-side MFA gate to the existing cookie-based Auth API. After password authentication, do not treat an AAL1 session as authenticated for protected routes. Expose only the minimum session state needed to perform TOTP challenge/verify.
2. Add TOTP factor listing, enrollment, challenge, and verification endpoints using Supabase Auth MFA APIs. Verify the resulting session is AAL2 before issuing/accepting it for protected routes.
3. Add a public registration and email OTP verification flow, separate from Central Admin authorization.
4. Enforce AAL2 in shared server authorization helpers used by every protected Admin API, not only in React.
5. Implement recovery-code storage/verification and admin-assisted reset only after a threat model and secure one-time-use design are reviewed. Do not store TOTP secrets in application tables.
6. Add tests for AAL1 denial, AAL2 access, refresh behavior, factor enrollment conflicts, unverified email, ordinary-user/admin separation, and recovery.
7. Deploy only after staging tests prove that at least one existing administrator can still authenticate and recover access.

## Deployment and configuration checks still required

- Verify Supabase Auth email OTP settings, email templates, SMTP delivery, OTP expiry, and rate limits in the Supabase dashboard.
- Verify the project MFA/TOTP configuration.
- Inspect current Auth users and existing factors without exposing secrets or deleting factors.
- Verify Cloudflare Pages Production and Preview environment variable names/values are present; never copy secret values into repository files.
- Confirm production callback/redirect URLs and allowed site URLs.

## Safety constraints

- No user, factor, session, role, or survey/activity data was modified during this audit.
- No Supabase migration or Auth configuration change was applied.
- No production deployment was triggered.
- Do not remove or replace existing factors during migration.
- Do not issue an AAL1 session cookie that can reach protected APIs.
- Do not rely on `sessionStorage`, React state, or hidden UI as an MFA security boundary.


## Implementation progress (branch work)

The following changes have been committed to the feature branch:

- Added a Supabase Auth MFA status endpoint that lists TOTP factors and identifies AAL1/AAL2 sessions.
- Added TOTP enrollment endpoint. It refuses to create another factor if a verified or pending TOTP factor already exists, avoiding accidental duplicate-factor creation.
- Added TOTP challenge/verify endpoint. It replaces the browser session cookies only after Supabase returns a new verified session.
- Added a dedicated authenticator screen with QR setup and six-digit verification, compatible with standard TOTP apps including Google Authenticator and Microsoft Authenticator.
- Password login now routes an AAL1 session to the MFA screen.
- Added Cloudflare Pages directory middleware for all `/api/admin/*` endpoints. It validates the Supabase user and denies AAL1 sessions with HTTP 428.
- `/api/auth/me` now requires AAL2 before returning Central Admin authorization.
- `/api/auth/sso-token` now requires AAL2 before exposing session tokens to connected portal clients.

## Not implemented / not yet verified

- Public signup and email OTP verification UI/API are now present on the feature branch. They depend on Supabase Email Confirmations being enabled and the confirmation email template rendering `{{ .Token }}` as a six-digit code. That Supabase setting/template has not been changed or verified yet.
- Recovery codes are not implemented. Current Supabase JavaScript Auth MFA documentation states recovery codes are not supported by that API; a second independently stored TOTP factor is the currently documented backup approach. If literal one-time recovery codes remain mandatory, they require a separately designed, hashed, single-use recovery mechanism with rate limiting and audit logging.
- Admin-authorized MFA reset workflow is not implemented. No existing factor is deleted or reset automatically.
- Database/RLS AAL2 policies have not been applied. Current implementation gates Cloudflare Admin APIs; a full database-wide AAL2 policy rollout requires auditing existing policies and every non-admin data access path first.
- Supabase Auth email confirmation, OTP template, MFA settings, and Cloudflare secrets were not changed.
- Build, typecheck, and live Supabase MFA integration tests have not been run from this connector session. Do not deploy or merge until these pass and an existing administrator completes a real login test.


## Additional signup implementation

- Added `/register` with email/password registration and a six-digit email OTP verification step.
- Added `/api/auth/signup` and `/api/auth/verify-email`; the latter sets HttpOnly session cookies only after Supabase confirms the signup OTP.
- New public accounts do not receive an administrator role. Accounts without an approved `app_metadata.role` remain outside Central Admin authorization.
- After email verification, new accounts are sent to mandatory TOTP enrollment before returning to the public portal.


## Email OTP expiry investigation (2026-12-20)

The reported browser URL contains `error=access_denied`, `error_code=otp_expired`, and a redirect to `localhost:3000`. This is consistent with the confirmation email still containing a one-time confirmation link that was expired or consumed by an email security scanner, and/or the Supabase Auth Site URL still pointing to a local development address. It does not prove that the six-digit OTP verification endpoint itself is failing.

Branch follow-up:
- Added `POST /api/auth/resend-email-otp`, which calls Supabase Auth `/auth/v1/resend` with `type: signup`.
- Added a resend button to the registration OTP screen, with visible feedback to use only the newest code.
- The app-side flow still expects the six-digit signup OTP and verifies it through `/auth/v1/verify` with `type: signup`.
- No Auth configuration, email template, SMTP, Site URL, redirect allow-list, production environment, user, or factor was changed.

Required Supabase Dashboard configuration before the OTP flow can work as designed:
1. Open Authentication > Email Templates > Confirm signup.
2. Replace the confirmation-link template with a code-only template. Example:
   `<h2>ยืนยันอีเมล</h2><p>รหัส OTP สำหรับสมัครสมาชิกของคุณคือ:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p><p>นำรหัส 6 หลักนี้ไปกรอกในหน้าสมัครสมาชิก ห้ามกดลิงก์ยืนยันในอีเมล</p>`
3. Remove any use of `{{ .ConfirmationURL }}` from that template. If any other email OTP flow is enabled, configure its corresponding Magic link or OTP template to use `{{ .Token }}` as well.
4. Open Authentication > URL Configuration. Set Site URL to `https://mahidol-lampang-portal.pages.dev` (or the intended canonical production origin) and ensure that origin plus the required preview origin(s) are in the Redirect URLs allow-list. Do not use `http://localhost:3000` as the hosted project's Site URL.
5. Confirm Email Confirmations is enabled, OTP length is 6, and the OTP expiry is suitable (default one hour); confirm SMTP delivery and disable link-tracking/rewrite features if they modify authentication links.
6. Request a fresh OTP using the registration page's resend button and verify using only the newest six-digit code.

Supabase's current documentation confirms that the email template determines whether users receive a link or an OTP; `{{ .Token }}` renders the code, while `{{ .ConfirmationURL }}` generates a one-time link that can be consumed by email prefetch/scanning. The dashboard configuration is a manual prerequisite because the available Supabase connector exposes project/database operations but not hosted Auth email-template or URL-configuration mutation.

Do not test against or modify an existing administrator account until a fresh, dedicated test signup succeeds and the TOTP enrollment path is verified.
