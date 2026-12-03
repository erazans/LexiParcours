# LexiParcours Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}`, `/users/{userId}/lists/{listId}`, and `/users/{userId}/groups/{groupId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Users can never enumerate (`/users` `allow list` is denied) or read another user's profile, vocabulary lists, or groups.
3. A vocabulary list or group document cannot be created or mutated unless its parent `/users/{userId}` document exists and its `uid` matches `request.auth.uid` (Master Gate).
4. Immutable identity and creation fields (`uid`, `ownerId`, `id`, `createdAt`) cannot be altered after creation.
5. Timestamps (`createdAt`, `updatedAt`) must equal `request.time` (server timestamps only).
6. Every string and array is strictly bounded to prevent resource exhaustion ("Denial of Wallet").
7. Every document ID (`userId`, `listId`, `groupId`) must match `^[a-zA-Z0-9_\-]+$` and be <= 128 chars.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on `/users/alice`**: `{ auth: null, op: "get", path: "/users/alice" }`
2. **Unverified email write on `/users/alice`**: `{ auth: { uid: "alice", token: { email_verified: false } }, op: "create", path: "/users/alice" }`
3. **Cross-user read (PII / progress leak)**: `{ auth: { uid: "bob", token: { email_verified: true } }, op: "get", path: "/users/alice" }`
4. **User collection enumeration**: `{ auth: { uid: "bob", token: { email_verified: true } }, op: "list", path: "/users" }`
5. **Identity spoofing on create**: `{ auth: { uid: "bob", token: { email_verified: true } }, op: "create", path: "/users/bob/lists/list-1", data: { ownerId: "alice", id: "list-1" } }`
6. **Shadow / ghost field injection**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "update", path: "/users/alice", data: { isAdmin: true, updatedAt: "serverTimestamp" } }`
7. **Immutable field tampering (`createdAt` / `uid`)**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "update", path: "/users/alice", data: { uid: "bob", createdAt: "serverTimestamp" } }`
8. **Client-forged timestamp**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "create", path: "/users/alice", data: { createdAt: "2020-01-01T00:00:00Z" } }`
9. **ID poisoning (1.5KB or invalid chars in listId)**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "create", path: "/users/alice/lists/bad$id..hack" }`
10. **Value poisoning (invalid theme enum or oversized string)**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "update", path: "/users/alice", data: { theme: "neon-hack", updatedAt: "serverTimestamp" } }`
11. **Array flooding (>600 words or wrong first element type)**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "create", path: "/users/alice/lists/list-big", data: { words: ["not-a-map"] } }`
12. **Orphaned subcollection write (parent `/users/alice` missing)**: `{ auth: { uid: "alice", token: { email_verified: true } }, op: "create", path: "/users/alice/groups/group-1", parentExists: false }`
