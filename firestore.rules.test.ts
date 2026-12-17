// Verification specification for Firestore Security Rules (Dirty Dozen test cases).
// Run against Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.

export const DIRTY_DOZEN_CASES = [
  { name: '01_unauthenticated_write', path: 'users/u1/receipts/r1', auth: null, op: 'create' },
  { name: '02_unverified_email', path: 'users/u1/receipts/r1', auth: { uid: 'u1', email_verified: false }, op: 'create' },
  { name: '03_cross_user_read', path: 'users/u1/receipts/r1', auth: { uid: 'u2', email_verified: true }, op: 'get' },
  { name: '04_owner_spoofing', path: 'users/u1/receipts/r1', auth: { uid: 'u1', email_verified: true }, payloadOverride: { ownerId: 'u2' }, op: 'create' },
  { name: '05_shadow_field_injection', path: 'users/u1/receipts/r1', auth: { uid: 'u1', email_verified: true }, payloadOverride: { isAdmin: true }, op: 'create' },
  { name: '06_invalid_document_id', path: 'users/u1/receipts/invalid$id', auth: { uid: 'u1', email_verified: true }, op: 'create' },
  { name: '07_forged_timestamp', path: 'users/u1/receipts/r1', auth: { uid: 'u1', email_verified: true }, payloadOverride: { createdAt: new Date(0) }, op: 'create' },
  { name: '08_mutate_immutable_createdAt', path: 'users/u1/receipts/r1', auth: { uid: 'u1', email_verified: true }, payloadOverride: { createdAt: new Date(1000) }, op: 'update' },
  { name: '09_mutate_completed_receipt', path: 'users/u1/receipts/completed1', auth: { uid: 'u1', email_verified: true }, payloadOverride: { total: 0 }, op: 'update' },
  { name: '10_oversized_items_array', path: 'users/u1/receipts/r1', auth: { uid: 'u1', email_verified: true }, payloadOverride: { itemsCount: 101 }, op: 'create' },
  { name: '11_oversized_store_name', path: 'users/u1/settings/store', auth: { uid: 'u1', email_verified: true }, payloadOverride: { storeName: 'A'.repeat(120) }, op: 'create' },
  { name: '12_cross_user_list', path: 'users/u1/receipts', auth: { uid: 'u2', email_verified: true }, op: 'list' }
] as const;
