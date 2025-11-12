import { readFileSync } from 'fs';
import { initializeApp, cert, getApps, ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let app;

if (typeof window === 'undefined') {
  if (!getApps().length) {
    const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH;
    if (!serviceAccountPath) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY_PATH must be set for server-side operations.');
    }
    const data = JSON.parse(readFileSync(serviceAccountPath, 'utf8')) as ServiceAccount;
    app = initializeApp({
      credential: cert(data)
    });
  } else {
    app = getApps()[0];
  }
}

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
