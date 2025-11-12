import { readFileSync } from 'fs';
import { resolve } from 'path';
import admin from 'firebase-admin';

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH || './firebase/serviceAccount.json';
const credentials = JSON.parse(readFileSync(resolve(serviceAccountPath), 'utf-8'));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(credentials)
  });
}

const db = admin.firestore();

async function seed() {
  const now = admin.firestore.Timestamp.now();
  const users = [
    { id: 'user_member', displayName: 'Member One', email: 'member@example.com', role: 'MEMBER' },
    { id: 'user_admin', displayName: 'Admin One', email: 'admin@example.com', role: 'ORG_ADMIN' },
    { id: 'user_super', displayName: 'Super Admin', email: 'super@example.com', role: 'SUPER_ADMIN' }
  ];

  const orgs = [
    { id: 'org_community', name: 'Community Helpers', ownerId: 'user_admin' },
    { id: 'org_science', name: 'Science Volunteers', ownerId: 'user_super' }
  ];

  for (const user of users) {
    await db.collection('users').doc(user.id).set({
      displayName: user.displayName,
      email: user.email,
      orgIds: [],
      createdAt: now,
      updatedAt: now
    });
  }

  for (const org of orgs) {
    await db.collection('organizations').doc(org.id).set({
      name: org.name,
      ownerId: org.ownerId,
      memberCount: 0,
      createdAt: now,
      updatedAt: now
    });
  }

  const memberships = [
    { userId: 'user_member', orgId: 'org_community', role: 'MEMBER' },
    { userId: 'user_admin', orgId: 'org_community', role: 'ORG_ADMIN' },
    { userId: 'user_super', orgId: 'org_science', role: 'SUPER_ADMIN' }
  ];

  for (const membership of memberships) {
    await db.collection('memberships').doc(`${membership.userId}_${membership.orgId}`).set({
      ...membership,
      status: 'active',
      createdAt: now,
      updatedAt: now
    });
    await db
      .collection('users')
      .doc(membership.userId)
      .update({ orgIds: admin.firestore.FieldValue.arrayUnion(membership.orgId) });
  }

  const entries = [
    { userId: 'user_member', orgId: 'org_community', start: new Date(), durationMinutes: 120 },
    { userId: 'user_admin', orgId: 'org_community', start: new Date(Date.now() - 86400000), durationMinutes: 95 },
    { userId: 'user_member', orgId: 'org_community', start: new Date(Date.now() - 172800000), durationMinutes: 60 }
  ];

  for (const entry of entries) {
    const start = admin.firestore.Timestamp.fromDate(entry.start);
    const end = admin.firestore.Timestamp.fromDate(new Date(entry.start.getTime() + entry.durationMinutes * 60000));
    await db.collection('timeEntries').add({
      ...entry,
      start,
      end,
      note: 'Seed entry',
      createdBy: entry.userId,
      createdAt: now,
      updatedAt: now,
      isAdjusted: false,
      source: 'member'
    });
  }

  console.log('Seed data written successfully.');
}

seed().then(() => process.exit(0));
