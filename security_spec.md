# Security Specification — huything.com

## 1. Data Invariants
1. **Identity Integrity**: No user may create or mutate a `DownloadItem`, `ItemComment`, `ForumThread`, `ForumReply`, `UserBookmark`, `UpvoteMarker`, `UserProfile`, or `UserPrivateInfo` with an `authorId` or `uid` different from `request.auth.uid`.
2. **Privilege Isolation**: Users registering `/users/{userId}` can only assign `role: "member"`; `role` cannot be escalated by non-admins. Email PII is isolated in `/users/{userId}/private/info` and readable only by owner or verified admin.
3. **Atomicity Guarantee**: Upvoting an item or thread MUST update `upvoteCount` by `+/-1` in the same atomic batch as creating/deleting `/upvotes/{uid}` (`existsAfter` / `!existsAfter`). Adding a comment or reply MUST increment `commentCount` or `replyCount` by `+1` atomically (`getAfter`).
4. **Master Gate & Terminal State Locking**: Replies cannot be created under a non-existent or `'locked'` `ForumThread` (unless admin). Once locked, non-admins cannot mutate thread content.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on create/update must match `request.time`; `createdAt` and `authorId` are immutable.
6. **Strict Keys & Sizing**: Every collection enforces `keys().hasAll(...)` + `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` per action on update, and `.size()` limits on every string and document ID (`isValidId`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Ghost Field Injection (Item Create)**: `{ ...validItem, isVerified: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects unknown key).
2. **Role Self-Escalation (User Create)**: `/users/attacker` with `{ uid: "attacker", role: "admin", ... }` -> `PERMISSION_DENIED`.
3. **Author Spoofing (Thread Create)**: `{ ...validThread, authorId: "victimUid" }` -> `PERMISSION_DENIED`.
4. **Email Spoofing (Admin Bypass)**: Authenticated with `email: "jroaimail@gmail.com"` and `email_verified: false` -> `PERMISSION_DENIED`.
5. **PII Blanket Read**: Non-owner reading `/users/victimUid/private/info` -> `PERMISSION_DENIED`.
6. **Orphaned Upvote Desync**: Creating `/items/item1/upvotes/user1` without atomically incrementing `items/item1.upvoteCount` -> `PERMISSION_DENIED`.
7. **Counter Inflation**: Updating `items/item1` with `upvoteCount: 999999` -> `PERMISSION_DENIED`.
8. **Locked Thread Bypass**: Posting a reply to `/threads/lockedThread/replies/r1` as non-admin -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/items/` with a 200-char or invalid-char ID (`"bad/id$1"`) -> `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: Updating `items/item1` `title` with a boolean `true` or 500-char string -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Creating a thread with `createdAt` set to a past client date instead of `request.time` -> `PERMISSION_DENIED`.
12. **Immutable Field Overwrite**: Author updating `threads/t1` and changing `authorId` or `createdAt` -> `PERMISSION_DENIED`.
