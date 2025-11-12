'use client';

import Link from 'next/link';
import { useAuthState } from 'react-firebase-hooks/auth';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { Button } from './ui/button';

export function AppHeader() {
  const [user] = useAuthState(auth);

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/dashboard" className="text-lg font-semibold text-brand">
          IEEE Volunteer Tracking
        </Link>
        <div className="flex items-center gap-3 text-sm">
          {user && <span className="hidden text-slate-600 md:inline">{user.email}</span>}
          {user ? (
            <Button variant="secondary" onClick={() => signOut(auth)}>
              Sign out
            </Button>
          ) : (
            <Button asChild>
              <Link href="/auth/sign-in">Sign in</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
