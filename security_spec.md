# Security Specification — StrukKita Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}/settings/{settingId}` and `/users/{userId}/receipts/{receiptId}` belongs exclusively to `userId`. Only the authenticated, email-verified user matching `userId` and `data.ownerId` may read, list, create, update, or delete.
2. **Terminal State Locking**: Once a `ReceiptRecord` reaches `status == "completed"`, its fields are immutable (only deletion is permitted by the owner). Drafts (`status == "draft"`) may be updated or transitioned to `"completed"`.
3. **Temporal & Identity Integrity**: `ownerId` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Bounded Payloads**: All strings have explicit `.size()` bounds; `items` array is strictly capped at `<= 100` entries; document IDs must match `^[a-zA-Z0-9_-]+$` and `<= 128` chars.
5. **No Shadow Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject unapproved fields.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read or write to `/users/uid1/receipts/r1` with `request.auth == null`.
2. **Unverified Email**: Write by signed-in user where `request.auth.token.email_verified == false`.
3. **Cross-User Access (IDOR)**: User `uid2` attempts `get`, `list`, `create`, or `delete` under `/users/uid1/...`.
4. **Owner Spoofing on Create**: User `uid1` creates `/users/uid1/receipts/r1` with `ownerId: "uid2"`.
5. **Shadow / Ghost Field Injection**: User `uid1` creates a receipt with extra field `isAdmin: true`.
6. **Path Variable Poisoning**: User `uid1` creates `/users/uid1/receipts/bad$id..!` violating `^[a-zA-Z0-9_-]+$`.
7. **Client Timestamp Forgery**: Create or update with `createdAt` or `updatedAt` not equal to `request.time`.
8. **Immortal Field Mutation**: Update an existing draft attempting to change `ownerId` or `createdAt`.
9. **Terminal State Bypass**: Update a receipt whose `existing().status == "completed"` to alter `total` or revert `status` to `"draft"`.
10. **Unbounded Array / DoW Attack**: Create a receipt with `items.size() > 100` or `items[0]` not a valid map.
11. **Oversized String Exhaustion**: Create a store profile with `storeName.size() > 80` or `notes.size() > 200`.
12. **Blanket List Query Bypass**: Attempt `list` on `/users/uid2/receipts` by `uid1` or missing `ownerId` ownership.
