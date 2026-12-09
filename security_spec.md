# Security Specification — Food Donation Connect

## Data Invariants
1. **Identity Integrity**: Every user profile, organization, donation, and pickup document must bind its creator/owner UID (`ownerUid` / `ngoOwnerUid`) to `request.auth.uid` on creation (unless created by a verified admin seeding initial records).
2. **Self-Verification Prevention**: Non-admin users creating a new NGO in `/organizations/{orgId}` must create it with `verificationStatus == 'pending'` and cannot modify `verificationStatus` or `verifiedId` afterward. Only verified admins may approve (`verified`) or revoke (`rejected`).
3. **Donation Safety Gate**: A donation cannot be created unless `safetyPassed == true`, `isCovered == true`, `isEdible == true`, `cleanEnvironmentConfirmed == true`, `foodName.size() >= 1`, and `portions > 0`.
4. **Verified NGO Reservation Gate**: A pickup reservation in `/pickups/{pickupId}` can only be created if the referenced NGO document in `/organizations/{ngoId}` exists, has `role == 'ngo'`, and has `verificationStatus == 'verified'`.
5. **Terminal State Locking**: Once a pickup reaches `status == 'completed'`, non-admin clients cannot mutate it back to an active state.
6. **Temporal Integrity**: `createdAt` / `updatedAt` timestamps on new writes and updates are validated against `request.time`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/donations/{id}`.
2. Spoofed `ownerUid` on `/donations/{id}` create (`ownerUid != request.auth.uid` as non-admin).
3. Unverified NGO (`verificationStatus == 'pending'`) attempting to create `/pickups/{id}`.
4. Donor organization (`role == 'donor'`) attempting to reserve food in `/pickups/{id}`.
5. Non-admin NGO self-promoting `verificationStatus` from `'pending'` to `'verified'` on `/organizations/{orgId}`.
6. Shadow field injection (`{ ..., isAdmin: true }`) on `/users/{uid}` or `/organizations/{orgId}`.
7. Empty `foodName: ""` or negative `portions: -5` on `/donations/{id}`.
8. Unsafe donation (`safetyPassed: false`) written to `/donations/{id}`.
9. Non-owner reading `/users/{otherUid}` (PII isolation breach).
10. Modifying immutable `createdAt` or `donorId` during donation/pickup update.
11. Mutating a `completed` pickup back to `'reserved'` as a non-admin.
12. Path traversal / oversized ID (`id.size() > 128`) in document ID variable.
