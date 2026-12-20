# Central Admin TOTP Recovery Runbook

Status: Operational recovery procedure for the mandatory Central Admin TOTP flow.
Scope: Central Admin accounts in Mahidol Activity & Survey Portal.
This is not a self-service MFA reset feature.

## 1. Prevent loss before it happens

During the initial TOTP enrollment:

1. Use the primary authenticator device and a separate, securely stored backup device.
2. Scan the same enrollment QR code on both devices before entering the first six-digit code.
3. Verify the code and finish enrollment only after both devices show the account entry.
4. Keep the backup device locked, encrypted, and physically separate from the primary device.
5. Do not send the QR code, TOTP secret, or screenshots through email, chat, or shared drives. Do not store the secret in browser storage.
6. Confirm that both devices generate valid codes before ending the setup session.

This duplicates the same TOTP seed across two controlled devices; it does not create a second Supabase factor. Treat either device and the seed as authentication secrets.

## 2. If the primary phone is lost

- Use the separately stored backup authenticator.
- Sign in with the existing email and password, then complete the TOTP challenge.
- Once signed in, report the lost device to the portal security contact.
- Review the account's sessions and security posture. If device compromise is suspected, use the full recovery procedure below rather than relying only on the backup device.

## 3. If every authenticator device is unavailable

A factor reset is a privileged security operation. It must not be exposed as a public endpoint or be executable by the affected account itself.

### Required approvals

1. The affected administrator opens a recovery request through an established institutional channel.
2. Verify identity using an independent institutional method (for example, in-person verification or a previously registered official contact). Do not accept proof from the locked-out portal session alone.
3. Require two authorized approvers: one Central Admin owner/administrator and one independent supervisor or designated IT/security operator. The affected user cannot approve their own reset.
4. Record the ticket/reference, target account, approvers, verification method, date/time, reason, and operator. Never record the TOTP secret or recovery QR.

### Technical reset

1. A designated Supabase project owner/operator signs in to the Supabase Dashboard using their own MFA-protected account.
2. Use a trusted, access-controlled server-side environment with the Supabase service-role credential. Never put the service-role key in the browser, a Cloudflare public variable, a Git commit, or a support ticket.
3. Identify the target user by immutable Auth user ID and list that user's factors. Confirm the factor ID and type with the recovery request.
4. Delete only the lost verified TOTP factor with the Supabase Auth Admin API:
   `supabase.auth.admin.mfa.deleteFactor({ userId, id })`.
   Supabase documents that deleting a verified factor logs the user out of all active sessions. Do not delete unrelated users' factors.
5. Tell the affected user to sign in with the existing email/password and immediately complete a fresh TOTP enrollment. Enroll on both the primary and backup devices before confirming.
6. Verify a successful AAL2 session and a denied AAL1 attempt on protected Admin APIs before closing the ticket.
7. Record the factor ID removed, operator, approvers, timestamps, and test result. Do not record any secret, QR code, access token, or six-digit code.

### Prohibited shortcuts

- No self-service "skip MFA", static bypass code, shared authenticator, email OTP fallback, or AAL1 admin session.
- No direct deletion of `auth.mfa_factors` rows with SQL.
- No service-role credential in frontend code or public Cloudflare variables.
- No factor deletion based only on a request from the affected portal session.
- No reset by an ordinary Central Admin without independent approval.

## 4. Recovery-code clarification

Supabase Dashboard's own account recovery codes protect a Supabase organization/dashboard user's login. They are not automatically recovery codes for end users of this portal's Supabase Auth tenant. Do not present those codes as portal-user recovery codes.

## 5. Post-recovery checklist

- [ ] Identity verification and two approvals recorded.
- [ ] Only the target user's lost factor was removed.
- [ ] Old sessions were invalidated by deleting the verified factor.
- [ ] New TOTP enrolled and verified on primary device.
- [ ] Backup device independently generates a valid code.
- [ ] AAL2 access succeeds.
- [ ] AAL1 access to protected Admin APIs and Central Admin RLS policies is denied.
- [ ] Incident record contains no secrets or authentication codes.
