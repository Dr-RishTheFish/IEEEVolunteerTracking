'use client';

import { format, parseISO } from 'date-fns';
import { httpsCallable } from 'firebase/functions';
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { EntriesTable } from '@/components/entries-table';
import { ExportButton } from '@/components/export-button';
import { Button } from '@/components/ui/button';
import { useActiveOrg } from '@/hooks/useActiveOrg';
import { useRole } from '@/hooks/useRole';
import { firestore } from '@/lib/firebase/client';
import { functions } from '@/lib/firebase/functions';
import { formatDuration } from '@/lib/utils';

interface AdminEntry {
  id: string;
  userId: string;
  userName?: string;
  start: Date;
  end?: Date | null;
  durationMinutes?: number | null;
  note?: string | null;
}

export default function AdminTimePage() {
  const role = useRole();
  const { activeOrgId } = useActiveOrg();
  const [entries, setEntries] = useState<AdminEntry[]>([]);
  const [userFilter, setUserFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [memberId, setMemberId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeOrgId) return;
    const constraints = [where('orgId', '==', activeOrgId)];
    if (userFilter) constraints.push(where('userId', '==', userFilter));
    const q = query(collection(firestore, 'timeEntries'), ...constraints, orderBy('start', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const mapped = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          userId: data.userId as string,
          start: data.start.toDate(),
          end: data.end ? data.end.toDate() : null,
          durationMinutes: data.durationMinutes ?? null,
          note: data.note ?? null
        };
      });
      setEntries(mapped);
    });
    return () => unsub();
  }, [activeOrgId, userFilter]);

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      const from = fromDate ? parseISO(fromDate) : null;
      const to = toDate ? parseISO(toDate) : null;
      const afterFrom = from ? entry.start >= from : true;
      const beforeTo = to ? entry.start <= to : true;
      return afterFrom && beforeTo;
    });
  }, [entries, fromDate, toDate]);

  const totals = useMemo(() => filtered.reduce((sum, entry) => sum + (entry.durationMinutes ?? 0), 0), [filtered]);

  if (role !== 'ORG_ADMIN' && role !== 'SUPER_ADMIN') {
    return <p className="px-6 py-10 text-sm text-red-600">You need admin access to view this page.</p>;
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const callable = httpsCallable(functions, 'adminAddEntry');
      await callable({
        orgId: activeOrgId,
        payload: {
          userId: memberId,
          start: startInput,
          end: endInput,
          note,
          reason
        }
      });
      setMemberId('');
      setStartInput('');
      setEndInput('');
      setNote('');
      setReason('');
    } finally {
      setLoading(false);
    }
  }

  const exportRows = filtered.map((entry) => ({
    User: entry.userId,
    Start: format(entry.start, 'PPpp'),
    End: entry.end ? format(entry.end, 'PPpp') : '',
    DurationMinutes: entry.durationMinutes ?? 0,
    Notes: entry.note ?? ''
  }));

  return (
    <div className="space-y-8 px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Time management</h1>
          <p className="text-sm text-slate-600">Review and adjust member time entries.</p>
        </div>
        <ExportButton filename="org-entries.xlsx" rows={exportRows} disabled={!exportRows.length} />
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Filters</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Member ID</label>
            <input
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              placeholder="user-id"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">From</label>
            <input
              type="date"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">To</label>
            <input
              type="date"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <div className="text-sm text-slate-600">Total: {formatDuration(totals)}</div>
          </div>
        </div>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Add manual entry</h2>
        <form onSubmit={handleAdd} className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <label className="text-sm font-medium text-slate-700">Member ID</label>
            <input
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Start</label>
            <input
              type="datetime-local"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={startInput}
              onChange={(e) => setStartInput(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">End</label>
            <input
              type="datetime-local"
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={endInput}
              onChange={(e) => setEndInput(e.target.value)}
              required
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-sm font-medium text-slate-700">Note</label>
            <textarea
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-sm font-medium text-slate-700">Reason (required for audit)</label>
            <textarea
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              required
            />
          </div>
          <div className="md:col-span-3">
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving…' : 'Save entry'}
            </Button>
          </div>
        </form>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-900">Entries</h2>
        <EntriesTable entries={filtered} />
      </section>
    </div>
  );
}
