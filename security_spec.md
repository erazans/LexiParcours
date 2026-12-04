# LexiParcours Security Specification — End-to-End Encrypted Secret-Key Cloud Sync

## 1. Data Invariants
1. **Zero Enumeration**: `allow list: if false` on `/syncVaults`, `/syncVaults/{vaultId}/lists`, and `/syncVaults/{vaultId}/groups`.
2. **High-Entropy Capability Addressing**: Every `{vaultId}` MUST be a 64-character lowercase SHA-256 hex digest (`^[a-f0-9]{64}$`) derived from a 120-bit random secret sync key (`LEXI-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`).
3. **Client-Side End-to-End Encryption (AES-256-GCM)**: All learning progress, preferences, vocabulary lists, and groups are encrypted locally before hitting Firestore; Firestore stores only opaque IV + ciphertext.
4. **Master Gate & Write Proof**: Every subcollection write under `/syncVaults/{vaultId}/lists/{listId}` and `/syncVaults/{vaultId}/groups/{groupId}` verifies parent vault existence and `writeProof` match (`matchesParentVaultProof`).
5. **Strict Schema & Bounds**: Exact key sets (`hasAll` + `hasOnly`), bounded ciphertext/IV/map sizes, immutable `vaultId`, `writeProof`, `version`, `id`, and `createdAt`, and server-enforced `request.time` timestamps.

## 2. Adversarial Payloads ("Dirty Dozen") Rejected with PERMISSION_DENIED
1. Listing `/syncVaults` -> denied (`allow list: if false`).
2. Listing `/syncVaults/{vaultId}/lists` -> denied (`allow list: if false`).
3. Creating a vault with a short or non-hex `vaultId` (e.g. `"my-vault"`) -> denied (`isValidVaultId`).
4. Creating a vault where `writeProof == vaultId` -> denied (`data.writeProof != data.vaultId`).
5. Shadow-field injection (e.g. `{ isAdmin: true }`) on create or update -> denied (`hasOnly` & `affectedKeys().hasOnly`).
6. Forging `createdAt` or `updatedAt` with client timestamps -> denied (`== request.time`).
7. Mutating `writeProof` or `version` on update -> denied (`incoming().writeProof == existing().writeProof`).
8. Creating an orphaned list under a non-existent `vaultId` -> denied (`matchesParentVaultProof`).
9. Creating a list with a mismatched `writeProof` -> denied (`matchesParentVaultProof`).
10. Oversized `profileCiphertext` (> 400,000 chars) or `ciphertext` (> 600,000 chars) -> denied (`.size()` bounds).
11. Deleting a parent vault `/syncVaults/{vaultId}` -> denied (`allow delete: if false`).
12. Accessing any unknown collection (e.g. `/users/{uid}`) -> denied by global default-deny catch-all.
