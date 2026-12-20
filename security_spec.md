# MKA Official Portal — Security Specification (Phase 0)

## Data Invariants
1. **No Public Staff Registration**: Only the bootstrapped Super Admin (`ruyelhossainmehedi@gmail.com`, verified email) or an active `super_admin` in `/staffUsers/{uid}` may create, update, disable, or delete staff accounts.
2. **Synchronous Revocation**: Setting `active: false` on `/staffUsers/{uid}` immediately revokes all Teacher and Clerk access across notices, routines, attendance, results, and admissions.
3. **PII Isolation**:
   - `/admissions/{applicationId}` stores private applicant and guardian PII; public visitors may only `create` with `status == 'submitted'`. Only `super_admin` and `clerk` may `get` or `list`.
   - `/attendance/{attendanceId}` is strictly private to active staff (`super_admin`, `teacher`, `clerk`).
   - `/studentResults/{resultId}` forbids public `list` queries so results cannot be scraped. Public `get` is permitted only by exact composite ID when `status == 'published'` and contains no personal contact PII.
4. **Immutable Audit Fields**: `createdBy`, `recordedBy`, `enteredBy`, `updatedBy`, and `createdAt` must strictly match `request.auth.uid` / `request.time` on creation and cannot be forged or overwritten on update.
5. **Bounded Payloads**: Every string, array (`periods <= 45`, `subjects <= 20`), and document ID (`^[a-zA-Z0-9_\-]+$`, `<= 128`) enforces strict size checks.

## Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated `setDoc('/staffUsers/attackerUid', { role: 'super_admin', active: true, ... })` (self-registration privilege escalation).
2. Verified unapproved user `updateDoc('/staffUsers/myUid', { role: 'super_admin' })` (role promotion).
3. Disabled teacher (`active: false`) `list('/attendance')` (revoked access bypass).
4. Spoofed unverified admin token (`email: 'ruyelhossainmehedi@gmail.com'`, `email_verified: false`) writing to `/staffUsers`.
5. Public visitor `list('/admissions')` or `get('/admissions/app-1')` (PII scraping).
6. Teacher `list('/admissions')` (unauthorized cross-role PII access).
7. Public visitor `create('/admissions/app-2', { ..., status: 'approved' })` (admission state shortcutting).
8. Public visitor `list('/studentResults')` (student record scraping).
9. Teacher `updateDoc('/studentResults/res-1', { status: 'published', ... })` (unauthorized result publishing).
10. Clerk `create('/notices/n-1', { ..., isVerified: true })` (shadow ghost field injection).
11. Teacher `create('/attendance/bad_id!!', { ... })` or 200-char ID (ID poisoning).
12. Clerk `create('/notices/n-2', { ..., createdAt: '2020-01-01T00:00:00Z' })` (client timestamp spoofing).
