'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { auth, firestore } from '@/lib/firebase/client';
import { Button } from './ui/button';
import { useActiveOrg } from '@/hooks/useActiveOrg';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase/functions';

export function ClockCard() {
  const { activeOrgId } = useActiveOrg();
  const [status, setStatus] = useState<'in' | 'out'>('out');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !activeOrgId) return;
    const q = query(
      collection(firestore, 'timeEntries'),
      where('userId', '==', user.uid),
      where('orgId', '==', activeOrgId),
      where('end', '==', null)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      setStatus(snapshot.empty ? 'out' : 'in');
    });
    return () => unsub();
  }, [activeOrgId]);

  async function handle(action: 'clockIn' | 'clockOut') {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const callable = httpsCallable(functions, action);
      await callable({ orgId: activeOrgId });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-600">Current status</p>
          <p className="mt-1 text-2xl font-semibold">
            {status === 'in' ? 'Clocked in' : 'Clocked out'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => handle('clockIn')} disabled={status === 'in' || loading}>
            Clock In
          </Button>
          <Button
            variant="secondary"
            onClick={() => handle('clockOut')}
            disabled={status === 'out' || loading}
          >
            Clock Out
          </Button>
        </div>
      </div>
    </div>
  );
}
