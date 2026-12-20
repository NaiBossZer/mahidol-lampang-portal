# Supabase RLS and Storage Security Audit

Audit date: 2026-12-20
Project: `rdnbodadxvvykfrxmeqn`
Purpose: Baseline audit for Central Admin mandatory TOTP/AAL2 work.
Important: This is a read-only snapshot of the connected Production database metadata. The migration in this branch has not been applied to Production.

## 1. Public schema baseline

Live catalog query results:

| Check | Result |
|---|---:|
| Tables in `public` | 79 |
| Tables without RLS | 0 |
| Tables with RLS but no policies | 0 |
| Views in `public` | 0 |

All 79 public tables have RLS enabled and at least one policy. This confirms RLS is switched on, but does not by itself prove that every policy has correct row-level semantics. Each policy still needs operation-by-operation allow/deny tests.

## 2. Central Admin AAL2 gap

Before this branch's hardening migration, several Central Admin policies authorized access based on `app_metadata.role` or `is_central_admin()` without requiring the JWT `aal` claim to be `aal2`. A permissive policy can also grant access even when another permissive policy is stricter.

The migration `20261220100000_central_admin_aal2_rls_and_rpc_hardening.sql` adds a **restrictive** policy named `central_admin_aal2_required` to all 79 current public tables and `storage.objects`. The predicate allows non-Central-Admin users to continue following their existing policies, but requires Central Admin JWTs to have `aal2` across every database table and Storage object. Because it is restrictive, it combines with existing permissive policies using AND.

The migration also adds independent AAL2 checks to high-impact `SECURITY DEFINER` RPCs for activity deletion, Central Admin user listing, role changes, and Central Admin calls to notification worker functions. Trigger-only functions lose direct RPC execute grants. Existing public survey submission and public registration-count flows are not changed by this migration.

## 3. Storage findings

Live bucket configuration:

| Bucket | Public | Assessment |
|---|---:|---|
| `activity-images` | Yes | Public read is consistent with published activity imagery; manager writes are policy-controlled. |
| `activity-media` | Yes | Public reads are allowed; Central Admin writes use role policies. The new restrictive policy requires AAL2 for Central Admin sessions. |
| `portal-media` | Yes | Public reads are allowed; Central Admin writes use role policies. The new restrictive policy requires AAL2 for Central Admin sessions. |
| `cctv-snapshots` | **Yes** | **Review required:** public bucket means object reads can be public regardless of an RLS read policy. Confirm that snapshots contain no identifiable or sensitive CCTV imagery. Do not assume the new AAL2 policy makes public-bucket reads private. |
| `electricity-source-docs` | No | Private bucket with authenticated role-based object policies; Central Admin access is AAL2-gated by the migration. |
| `safety-checklist-evidence` | No | Private bucket with owner/manager policies; unchanged by Central Admin-only AAL2 gate unless the caller also has a Central Admin role. |
| `facility-inspection-evidence` | No | Private bucket with inspection assignment/inspector policies; existing staff workflows are preserved. |

The migration does not change bucket visibility. The `cctv-snapshots` bucket must be reviewed with its owning application before changing it to private, because that could break existing CCTV display workflows. A public bucket's public downloads are not made private by the Central Admin AAL2 gate; that gate protects authenticated Central Admin requests only.

## 4. SECURITY DEFINER advisor findings

The Supabase Security Advisor baseline reported:

- 10 `SECURITY DEFINER` functions executable by `anon`.
- 19 `SECURITY DEFINER` functions executable by `authenticated`.
- Leaked-password protection disabled in Auth settings.

Not every advisor finding is automatically a vulnerability: public RPCs such as `can_submit_survey` and `get_public_activity_registration_count` support intentional public workflows and need their own input/authorization review. Trigger functions do not need direct client EXECUTE privileges, so the migration revokes those grants. Manager-only worker functions retain authenticated access but continue to check manager authorization; Central Admin callers additionally require AAL2. High-impact Central Admin RPCs enforce both role and AAL2 inside the function body because SECURITY DEFINER execution bypasses table RLS.

A fresh Security Advisor run is still required after the migration is applied to a disposable/staging database. Remaining advisor findings must be triaged individually; do not blanket-revoke all SECURITY DEFINER functions because that could break public survey, registration, or facility workflows.

## 5. Regression tests added

`supabase/tests/central_admin_aal2_rls.test.sql` checks:

- AAL1 Central Admin fails the AAL2 gate.
- AAL2 Central Admin passes.
- Ordinary authenticated staff are not accidentally blocked by the Central Admin-only gate.
- No public table is missing RLS or all policies.
- Every public table has a restrictive AAL2 policy.
- `storage.objects` has the restrictive AAL2 policy.
- Anonymous callers cannot execute selected privileged or trigger-only RPCs.

Run the tests against a local Supabase database using the repository's normal migration/test workflow before applying the migration anywhere hosted.

## 6. Deliberate non-changes

- No SQL migration has been applied to Production.
- No table data, user, role, MFA factor, Storage object, or bucket visibility has been changed.
- Public survey responses and public activity registration remain available under their existing explicit policies.
- The AAL2 gate applies only to Central Admin JWT roles; ordinary staff and public users keep their existing authorization model.
- The restrictive policy is present on all 79 public tables, but its predicate is conditional: only Central Admin JWT roles require AAL2. Public users and ordinary authenticated staff retain their existing authorization model.

## 7. Remaining release gates

1. Apply migrations to a disposable/staging database, not Production.
2. Run `supabase test db` and resolve every failure.
3. Re-run Security Advisor and review every remaining SECURITY DEFINER finding.
4. Review `cctv-snapshots` public exposure with the owning application.
5. Test public survey submission, activity registration, facility inspection, and existing manager workflows to ensure no regression.
6. Test Central Admin AAL1 denial and AAL2 success through both direct Data API/RLS and Cloudflare Admin APIs.
7. Only after those checks pass, request approval to merge/deploy.
