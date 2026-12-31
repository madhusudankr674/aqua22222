# Aqua Connect Firestore Security Specification (Phase 0)

## Data Invariants
1. Every document ID (`userId`, `complaintId`, `eventId`) matches `^[a-zA-Z0-9_\-]+$` and is `<= 128` characters.
2. Users cannot self-assign `engineer` or `admin` roles on `/users/{userId}` creation or updates.
3. A complaint's `citizenUid` must strictly match `request.auth.uid` on creation and is immutable afterward.
4. `complaints/{complaintId}` contains PII (`mobile`, `citizenName`) and can only be read by its owner (`citizenUid == request.auth.uid`) or an authorized admin/engineer (`isAdmin()`).
5. `complaintPublic/{complaintId}` stores zero raw phone numbers or emails; it stores only `mobileLast4` and status/photo metadata for Complaint ID tracking.
6. Every complaint may store at most 3 `imageUrls` (HTTPS URLs only; never raw base64 `data:` blobs inside Firestore).
7. `createdAt` and `updatedAt` are strictly validated against `request.time`.
8. Once a complaint reaches `status == 'Resolved'`, non-admin updates are locked.
9. Timeline entries under `complaints/{complaintId}/timeline/{eventId}` are append-only (no update/delete by non-admins).
10. Every standard write requires `request.auth.token.email_verified == true`.

## Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Complaint**: Citizen creates complaint with `citizenUid: "other-user-uid"` -> DENIED.
2. **Self-Assigned Engineer Role**: Citizen creates `/users/{uid}` with `role: "engineer"` -> DENIED.
3. **Shadow Field Injection**: Citizen submits complaint with extra `"isVerified": true` -> DENIED (`hasOnly`).
4. **Data URL / Base64 Blob Poisoning**: Citizen puts `imageUrls: ["data:image/jpeg;base64,..."]` -> DENIED (must be HTTPS URL and `<= 3` items).
5. **Array Overflow**: Citizen submits `imageUrls` with 4 items -> DENIED (`size() <= 3`).
6. **ID Poisoning**: Document ID contains spaces, slashes, or exceeds 128 chars -> DENIED (`isValidId`).
7. **PII Blanket Read**: Non-owner authenticated user reads another citizen's `/complaints/{id}` -> DENIED.
8. **Unfiltered List Scraping**: Non-admin runs `list` on `/complaints` without `where('citizenUid', '==', uid)` -> DENIED.
9. **Spoofed Timestamp**: Client passes `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> DENIED (`== request.time`).
10. **Status Shortcutting**: Citizen creates complaint with `status: "Resolved"` -> DENIED (must start as `"Submitted"`).
11. **Terminal State Tampering**: Non-admin modifies a complaint whose existing status is `"Resolved"` -> DENIED.
12. **Unverified Email Spoof**: Token carries admin email with `email_verified: false` -> DENIED.
