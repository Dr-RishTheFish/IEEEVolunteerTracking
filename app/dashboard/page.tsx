'use client';

import { useAuthState } from 'react-firebase-hooks/auth';
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { format, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { auth, firestore } from '@/lib/firebase/client';
import { ClockCard } from '@/components/clock-card';
import { OrgSwitcher } from '@/components/org-switcher';
import { EntriesTable, EntriesTableRow } from '@/components/entries-table';
import { useActiveOrg } from '@/hooks/useActiveOrg';

function computeTotals(entries: EntriesTableRow[]) {
  return entries.reduce((acc, entry) => acc + (entry.durationMinutes ?? 0), 0);
}

export default function DashboardPage() {
  const { activeOrgId } = useActiveOrg();
  const [user] = useAuthState(auth);
  const [entries, setEntries] = useState<EntriesTableRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !activeOrgId) {
      setEntries([]);
      return;
    }
    setLoading(true);
    const q = query(
      collection(firestore, 'timeEntries'),
      where('userId', '==', user.uid),
      where('orgId', '==', activeOrgId),
      orderBy('start', 'desc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const next = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          start: data.start.toDate(),
          end: data.end ? data.end.toDate() : null,
          durationMinutes: data.durationMinutes ?? null,
          note: data.note ?? null
        };
      });
      setEntries(next);
      setLoading(false);
    });
    return () => unsub();
  }, [activeOrgId, user]);

  const today = startOfDay(new Date());
  const week = startOfWeek(new Date(), { weekStartsOn: 1 });
  const month = startOfMonth(new Date());

  const totals = useMemo(() => {
    const todayMinutes = computeTotals(entries.filter((entry) => entry.start >= today));
    const weekMinutes = computeTotals(entries.filter((entry) => entry.start >= week));
    const monthMinutes = computeTotals(entries.filter((entry) => entry.start >= month));
    return { todayMinutes, weekMinutes, monthMinutes };
  }, [entries, today, week, month]);

  return (
    <div className="space-y-8 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-600">Track your volunteer time and manage your organizations.</p>
        </div>
        <OrgSwitcher />
      </div>
      <ClockCard />
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Today', value: totals.todayMinutes },
          { label: 'This week', value: totals.weekMinutes },
          { label: 'This month', value: totals.monthMinutes }
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-600">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold">{Math.round((item.value / 60) * 10) / 10} hrs</p>
          </div>
        ))}
      </div>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-900">Recent entries</h2>
          <span className="text-sm text-slate-500">Updated {format(new Date(), 'PPpp')}</span>
        </div>
        <EntriesTable entries={entries} />
        {loading && <p className="text-sm text-slate-500">Loading entries…</p>}
      </section>
    </div>
  );
}
