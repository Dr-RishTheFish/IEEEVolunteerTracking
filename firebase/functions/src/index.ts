import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { Timestamp } from 'firebase-admin/firestore';
import { addDays, differenceInMinutes, isBefore } from 'date-fns';
import { z } from 'zod';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

const roleSchema = z.enum(['MEMBER', 'ORG_ADMIN', 'SUPER_ADMIN']);

const entryPayloadSchema = z.object({
  userId: z.string(),
  start: z.union([z.string(), z.number(), z.date()]).transform((value) => new Date(value)),
  end: z.union([z.string(), z.number(), z.date()]).transform((value) => new Date(value)),
  note: z.string().max(500).optional(),
  reason: z.string().min(5),
  roundToFive: z.boolean().optional()
});

const dateFilter = z
  .union([z.string(), z.number(), z.date()])
  .transform((value) => (value ? new Date(value) : undefined));

const listSchema = z.object({
  userId: z.string().optional(),
  from: dateFilter.optional(),
  to: dateFilter.optional(),
  page: z.number().min(0).default(0),
  pageSize: z.number().min(1).max(100).default(25)
});

const inviteSchema = z.object({
  orgId: z.string(),
  email: z.string().email(),
  role: roleSchema
});

const acceptSchema = z.object({
  token: z.string()
});

function requireAuth(context: functions.https.CallableContext) {
  const uid = context.auth?.uid;
  if (!uid) {
    throw new functions.https.HttpsError('unauthenticated', 'Authentication required');
  }
  return uid;
}

async function assertOrgAccess(userId: string, orgId: string) {
  const membershipDoc = await db.collection('memberships').doc(`${userId}_${orgId}`).get();
  if (!membershipDoc.exists) {
    throw new functions.https.HttpsError('permission-denied', 'Membership required');
  }
  const membership = membershipDoc.data() as { role: string; status: string };
  if (membership.status !== 'active') {
    throw new functions.https.HttpsError('failed-precondition', 'Membership inactive');
  }
  return membership;
}

async function ensureNoOverlap(userId: string, orgId: string, start: Date, end: Date, excludeId?: string) {
  const snapshot = await db
    .collection('timeEntries')
    .where('userId', '==', userId)
    .where('orgId', '==', orgId)
    .get();
  for (const doc of snapshot.docs) {
    if (doc.id === excludeId) continue;
    const data = doc.data();
    const existingStart: Date = data.start.toDate();
    const existingEnd: Date | null = data.end ? data.end.toDate() : null;
    if (!existingEnd) continue;
    const overlaps = start < existingEnd && end > existingStart;
    if (overlaps) {
      throw new functions.https.HttpsError('failed-precondition', 'Time entry overlaps with an existing entry');
    }
  }
}

function computeDurationMinutes(start: Date, end: Date) {
  if (!isBefore(start, end)) {
    throw new functions.https.HttpsError('invalid-argument', 'End must be after start');
  }
  return Math.max(1, Math.ceil(differenceInMinutes(end, start)));
}

function roundToFive(date: Date) {
  const ms = 1000 * 60 * 5;
  return new Date(Math.round(date.getTime() / ms) * ms);
}

async function writeAudit(orgId: string, entryId: string, action: 'CREATE' | 'UPDATE' | 'DELETE' | 'ADJUST', actorUserId: string, before: any, after: any, reason?: string) {
  await db.collection('auditLogs').add({
    orgId,
    entryId,
    action,
    actorUserId,
    before,
    after,
    reason,
    at: Timestamp.now()
  });
}

export const clockIn = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  if (!orgId) throw new functions.https.HttpsError('invalid-argument', 'orgId required');
  await assertOrgAccess(uid, orgId);
  const active = await db
    .collection('timeEntries')
    .where('userId', '==', uid)
    .where('orgId', '==', orgId)
    .where('end', '==', null)
    .limit(1)
    .get();
  if (!active.empty) {
    throw new functions.https.HttpsError('failed-precondition', 'Already clocked in');
  }
  const now = Timestamp.now();
  await db.collection('timeEntries').add({
    userId: uid,
    orgId,
    start: now,
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    source: 'member',
    isAdjusted: false
  });
  return { status: 'clocked_in' };
});

export const clockOut = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  if (!orgId) throw new functions.https.HttpsError('invalid-argument', 'orgId required');
  await assertOrgAccess(uid, orgId);
  const active = await db
    .collection('timeEntries')
    .where('userId', '==', uid)
    .where('orgId', '==', orgId)
    .where('end', '==', null)
    .limit(1)
    .get();
  if (active.empty) {
    throw new functions.https.HttpsError('failed-precondition', 'No active session');
  }
  const doc = active.docs[0];
  const start: Date = doc.data().start.toDate();
  const end = new Date();
  if (!isBefore(start, end)) {
    throw new functions.https.HttpsError('invalid-argument', 'End must be after start');
  }
  const durationMinutes = computeDurationMinutes(start, end);
  await doc.ref.update({
    end: Timestamp.fromDate(end),
    durationMinutes,
    updatedAt: Timestamp.now()
  });
  return { status: 'clocked_out', durationMinutes };
});

export const getMyEntries = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  if (!orgId) throw new functions.https.HttpsError('invalid-argument', 'orgId required');
  await assertOrgAccess(uid, orgId);
  const { from, to, page = 0, pageSize = 25 } = listSchema.parse(data.filters ?? {});
  let queryRef: FirebaseFirestore.Query = db
    .collection('timeEntries')
    .where('userId', '==', uid)
    .where('orgId', '==', orgId)
    .orderBy('start', 'desc')
    .limit(pageSize);
  if (from) {
    queryRef = queryRef.where('start', '>=', Timestamp.fromDate(from));
  }
  if (to) {
    queryRef = queryRef.where('start', '<=', Timestamp.fromDate(to));
  }
  const snapshot = await queryRef.offset(page * pageSize).get();
  return { entries: snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) };
});

export const adminListEntries = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  const filters = listSchema.parse(data.filters ?? {});
  const membership = await assertOrgAccess(uid, orgId);
  if (!['ORG_ADMIN', 'SUPER_ADMIN'].includes(membership.role)) {
    throw new functions.https.HttpsError('permission-denied', 'Admin role required');
  }
  let queryRef: FirebaseFirestore.Query = db
    .collection('timeEntries')
    .where('orgId', '==', orgId)
    .orderBy('start', 'desc')
    .limit(filters.pageSize);
  if (filters.userId) {
    queryRef = queryRef.where('userId', '==', filters.userId);
  }
  if (filters.from) {
    queryRef = queryRef.where('start', '>=', Timestamp.fromDate(filters.from));
  }
  if (filters.to) {
    queryRef = queryRef.where('start', '<=', Timestamp.fromDate(filters.to));
  }
  const snapshot = await queryRef.offset(filters.page * filters.pageSize).get();
  return { entries: snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) };
});

export const adminAddEntry = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  const membership = await assertOrgAccess(uid, orgId);
  if (!['ORG_ADMIN', 'SUPER_ADMIN'].includes(membership.role)) {
    throw new functions.https.HttpsError('permission-denied', 'Admin role required');
  }
  const payload = entryPayloadSchema.parse(data.payload);
  let start = payload.start;
  let end = payload.end;
  if (payload.roundToFive) {
    start = roundToFive(start);
    end = roundToFive(end);
  }
  await ensureNoOverlap(payload.userId, orgId, start, end);
  const durationMinutes = computeDurationMinutes(start, end);
  const entry = {
    userId: payload.userId,
    orgId,
    start: Timestamp.fromDate(start),
    end: Timestamp.fromDate(end),
    durationMinutes,
    note: payload.note ?? null,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    createdBy: uid,
    editedBy: uid,
    isAdjusted: true,
    source: 'admin'
  };
  const docRef = await db.collection('timeEntries').add(entry);
  await writeAudit(orgId, docRef.id, 'CREATE', uid, null, entry, payload.reason);
  return { id: docRef.id };
});

const editSchema = z.object({
  start: z.union([z.string(), z.number(), z.date()]).optional().transform((val) => (val ? new Date(val) : undefined)),
  end: z.union([z.string(), z.number(), z.date()]).optional().transform((val) => (val ? new Date(val) : undefined)),
  note: z.string().max(500).optional(),
  reason: z.string().min(5),
  roundToFive: z.boolean().optional()
});

export const adminEditEntry = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  const entryId = data.entryId as string;
  const membership = await assertOrgAccess(uid, orgId);
  if (!['ORG_ADMIN', 'SUPER_ADMIN'].includes(membership.role)) {
    throw new functions.https.HttpsError('permission-denied', 'Admin role required');
  }
  const patch = editSchema.parse(data.patch);
  const docRef = db.collection('timeEntries').doc(entryId);
  const snapshot = await docRef.get();
  if (!snapshot.exists) {
    throw new functions.https.HttpsError('not-found', 'Entry not found');
  }
  const before = snapshot.data()!;
  let start: Date = before.start.toDate();
  let end: Date = before.end?.toDate();
  if (patch.start) start = patch.start;
  if (patch.end) end = patch.end;
  if (patch.roundToFive) {
    start = roundToFive(start);
    end = roundToFive(end);
  }
  await ensureNoOverlap(before.userId, orgId, start, end, entryId);
  const durationMinutes = computeDurationMinutes(start, end);
  const updates = {
    start: Timestamp.fromDate(start),
    end: Timestamp.fromDate(end),
    durationMinutes,
    note: patch.note ?? before.note ?? null,
    editedBy: uid,
    updatedAt: Timestamp.now(),
    isAdjusted: true
  };
  await docRef.update(updates);
  await writeAudit(orgId, entryId, 'UPDATE', uid, before, updates, patch.reason);
  return { status: 'updated' };
});

export const adminDeleteEntry = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  const entryId = data.entryId as string;
  const reason = data.reason as string;
  const membership = await assertOrgAccess(uid, orgId);
  if (!['ORG_ADMIN', 'SUPER_ADMIN'].includes(membership.role)) {
    throw new functions.https.HttpsError('permission-denied', 'Admin role required');
  }
  if (!reason) throw new functions.https.HttpsError('invalid-argument', 'Reason required');
  const docRef = db.collection('timeEntries').doc(entryId);
  const snapshot = await docRef.get();
  if (!snapshot.exists) {
    throw new functions.https.HttpsError('not-found', 'Entry not found');
  }
  const before = snapshot.data();
  await docRef.delete();
  await writeAudit(orgId, entryId, 'DELETE', uid, before, null, reason);
  return { status: 'deleted' };
});

export const exportEntriesXlsx = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const orgId = data.orgId as string;
  const scope: 'me' | 'member' | 'org' = data.scope;
  await assertOrgAccess(uid, orgId);
  let queryRef = db.collection('timeEntries').where('orgId', '==', orgId);
  if (scope === 'me') {
    queryRef = queryRef.where('userId', '==', uid);
  } else if (scope === 'member') {
    queryRef = queryRef.where('userId', '==', data.userId);
  }
  const snapshot = await queryRef.get();
  return { entries: snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) };
});

export const inviteUser = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const payload = inviteSchema.parse(data);
  const membership = await assertOrgAccess(uid, payload.orgId);
  if (!['ORG_ADMIN', 'SUPER_ADMIN'].includes(membership.role)) {
    throw new functions.https.HttpsError('permission-denied', 'Admin role required');
  }
  const token = db.collection('invites').doc().id;
  const invite = {
    orgId: payload.orgId,
    email: payload.email,
    role: payload.role,
    status: 'pending',
    token,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    expiresAt: Timestamp.fromDate(addDays(new Date(), 7))
  };
  await db.collection('invites').doc(token).set(invite);
  return { token };
});

export const acceptInvite = functions.https.onCall(async (data, context) => {
  const uid = requireAuth(context);
  const { token } = acceptSchema.parse(data);
  const inviteDoc = await db.collection('invites').doc(token).get();
  if (!inviteDoc.exists) throw new functions.https.HttpsError('not-found', 'Invite not found');
  const invite = inviteDoc.data()!;
  if (invite.status !== 'pending') {
    throw new functions.https.HttpsError('failed-precondition', 'Invite already used');
  }
  if (invite.expiresAt.toDate() < new Date()) {
    throw new functions.https.HttpsError('failed-precondition', 'Invite expired');
  }
  await db.collection('memberships').doc(`${uid}_${invite.orgId}`).set({
    userId: uid,
    orgId: invite.orgId,
    role: invite.role,
    status: 'active',
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now()
  });
  await db
    .collection('users')
    .doc(uid)
    .update({
      orgIds: admin.firestore.FieldValue.arrayUnion(invite.orgId),
      updatedAt: Timestamp.now()
    });
  await inviteDoc.ref.update({ status: 'accepted', updatedAt: Timestamp.now() });
  return { status: 'accepted' };
});
