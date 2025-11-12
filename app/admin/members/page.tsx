'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firestore } from '@/lib/firebase/client';
import { functions } from '@/lib/firebase/functions';
import { Button } from '@/components/ui/button';
import { useActiveOrg } from '@/hooks/useActiveOrg';
import { useRole } from '@/hooks/useRole';

export default function AdminMembersPage() {
  const role = useRole();
  const { activeOrgId } = useActiveOrg();
  const [members, setMembers] = useState<{ id: string; email: string; role: string }[]>([]);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'MEMBER' | 'ORG_ADMIN'>('MEMBER');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrgId) return;
    const q = query(collection(firestore, 'memberships'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .filter((doc) => doc.data().orgId === activeOrgId && doc.data().status === 'active')
        .map((doc) => ({
          id: doc.id,
          email: doc.data().email ?? doc.data().userId,
          role: doc.data().role as string
        }));
      setMembers(data);
    });
    return () => unsub();
  }, [activeOrgId]);

  if (role !== 'ORG_ADMIN' && role !== 'SUPER_ADMIN') {
    return <p className="px-6 py-10 text-sm text-red-600">You need admin access to view this page.</p>;
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrgId) return;
    setLoading(true);
    setMessage(null);
    try {
      const callable = httpsCallable(functions, 'inviteUser');
      await callable({ orgId: activeOrgId, email, role: inviteRole });
      setMessage('Invitation sent.');
      setEmail('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8 px-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Members</h1>
        <p className="text-sm text-slate-600">Invite and manage organization members.</p>
      </div>
      <form onSubmit={handleInvite} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label className="text-sm font-medium text-slate-700">Email</label>
          <input
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700">Role</label>
          <select
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as 'MEMBER' | 'ORG_ADMIN')}
          >
            <option value="MEMBER">Member</option>
            <option value="ORG_ADMIN">Org admin</option>
          </select>
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? 'Sending…' : 'Send invite'}
        </Button>
        {message && <p className="text-sm text-green-600">{message}</p>}
      </form>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-900">Active members</h2>
        <ul className="space-y-3">
          {members.map((member) => (
            <li key={member.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{member.email}</p>
                  <p className="text-xs uppercase tracking-wide text-slate-500">{member.role}</p>
                </div>
              </div>
            </li>
          ))}
          {members.length === 0 && <p className="text-sm text-slate-500">No members yet.</p>}
        </ul>
      </section>
    </div>
  );
}
