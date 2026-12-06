# Security Specification & Hardened Rules Audit

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}`, `/users/{userId}/sessions/{sessionId}`, and `/users/{userId}/bookmarks/{bookmarkId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`.
2. **Immortal Identity & Temporal Fields**: `ownerId`, `id`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on creation and every update.
3. **Bounded Payloads**: All strings have explicit `.size()` upper bounds, `patternEvents` arrays are capped at 100 elements with element type/size checks on index 0, and document IDs are validated against `^[a-zA-Z0-9_\-]+$` (max 128 chars).
4. **Zero-Trust Keys**: No shadow/ghost fields are allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly`).

## 2. "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1/sessions/s1` -> `PERMISSION_DENIED`
2. Unverified email (`email_verified: false`) create on `/users/uid1` -> `PERMISSION_DENIED`
3. Cross-user read/list/write (`auth.uid = uid2` accessing `/users/uid1/sessions`) -> `PERMISSION_DENIED`
4. Identity spoofing on create (`auth.uid = uid1` setting `ownerId: "uid2"`) -> `PERMISSION_DENIED`
5. Shadow/ghost field injection on create (`extraAdminFlag: true`) -> `PERMISSION_DENIED`
6. Shadow field injection on update (`affectedKeys` includes `ownerId` or `unknownField`) -> `PERMISSION_DENIED`
7. Client-forged timestamp (`createdAt` or `updatedAt != request.time`) -> `PERMISSION_DENIED`
8. Path ID poisoning (`sessionId` = `"bad/id!"` or >128 chars) -> `PERMISSION_DENIED`
9. Resource exhaustion (`patternEvents` array with 101 items or >2000-char `notes`) -> `PERMISSION_DENIED`
10. Invalid enum value (`rootNote: "Z#"` or `theme: "neon"`) -> `PERMISSION_DENIED`
11. Out-of-range calibration values (`a4Freq: 9999` or `wordPauseMs: -50`) -> `PERMISSION_DENIED`
12. Type poisoning on update (`isSolved: "yes"` instead of boolean) -> `PERMISSION_DENIED`

## 3. Red Team Audit Summary
- **Master Gate & PII Isolation**: All user data and settings live under `/users/{userId}` with `isOwner(userId) && isVerified()`. Zero public blanket reads or list exposure.
- **Validation Blueprints**: `isValidUserProfile`, `isValidPuzzleSession`, `isValidBookmark` are enforced on both `create` and `update`.
- **Action-Based Updates**: Updates explicitly partition allowed mutated keys (`updateCalibration`, `updateSessionContent`, `toggleSessionSolved`).
