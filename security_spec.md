# ATHAR Security Specification (Firestore Rules TDD)

## 1. Data Invariants
1. **Production vs. Test Isolation**: Production collections (`athar_prod_*`) and isolated test collections (`athar_test_*`) are completely separate paths. Clearing test data can never touch production collections (`athar_prod_*` disallow destructive deletes by public clients).
2. **Strict Schema & Size Bounds**: Every document enforces exact allowed/required keys (`hasAll` + `hasOnly`), strict string `.size()` limits, bounded array sizes (`components.size() <= 5`, `researchSources.size() <= 20`), valid enum values, and regex-validated document IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
3. **Immutability & State Transitions**:
   - `createdAt`, `id`, and `sourceExperienceId` are immutable on update.
   - `Initiative.status` transitions only from `pending_review` -> `published` (terminal published state cannot be reverted or tampered with).
   - `ImpactChain` update can only flip `opened` from `false` -> `true` (`affectedKeys().hasOnly(['opened'])`).
4. **Zero PII Exposure**: ATHAR stores community initiative metadata, non-PII contributor aliases, and anonymized session scores/gaps—never emails, phone numbers, addresses, or credentials.

## 2. Adversarial Payloads Blocked by Rules ("Dirty Dozen")
1. **Ghost Field Injection on Experience**: Creating an experience with an extra undocumented key (`isAdmin: true`) -> Denied by `hasOnly`.
2. **Oversized Transcript DoS**: Submitting a 200KB transcript string -> Denied by `transcript.size() <= 20000`.
3. **ID Poisoning**: Creating a document with a 500-char or special-character document ID (`../prod`) -> Denied by `isValidId(id)`.
4. **Invalid Initiative Category**: Creating a `LearnerSession` with `category: "unknown_cat"` -> Denied by enum allowlist.
5. **Component Overflow**: Creating an `Initiative` with 50 components -> Denied by `components.size() <= 5`.
6. **Status Downgrade / Terminal State Tampering**: Updating a `published` initiative back to `pending_review` -> Denied by `existing().status == 'pending_review' && incoming().status == 'published'`.
7. **Immutable Timestamp Mutation**: Changing `createdAt` during an `Initiative` publish update -> Denied by `affectedKeys().hasOnly(['status', 'publishedAt'])`.
8. **Shadow Update on ImpactChain**: Modifying `brief` or `fromLearner` when marking an impact chain as `opened` -> Denied by `affectedKeys().hasOnly(['opened'])`.
9. **Out-of-Range Learner Score**: Submitting `score: 999` or `score: -10` -> Denied by `score >= 0 && score <= 100`.
10. **Production Deletion Attempt**: Attempting `delete` on `/athar_prod_initiatives/{id}` -> Denied by `allow delete: if false`.
11. **Diagnostic Probe Pollution**: Writing arbitrary large payloads to `/athar_test_diagnostics/{id}` -> Denied by `isValidDiagnostic`.
12. **Unmatched Collection Access**: Reading or writing `/admins/fake` or `/secrets/key` -> Denied by default-deny catch-all `match /{document=**} { allow read, write: if false; }`.
