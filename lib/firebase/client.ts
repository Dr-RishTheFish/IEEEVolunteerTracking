import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { firebaseClientConfig } from './config';

const app = getApps().length === 0 ? initializeApp(firebaseClientConfig) : getApps()[0];

export const auth = getAuth(app);
export const firestore = getFirestore(app);
export default app;
