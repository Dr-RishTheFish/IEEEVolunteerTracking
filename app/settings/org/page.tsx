'use client';

import { doc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useActiveOrg } from '@/hooks/useActiveOrg';
import { firestore } from '@/lib/firebase/client';

export default function OrgSettingsPage() {
  const { activeOrgId, orgs } = useActiveOrg();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrgId) return;
    const org = orgs.find((o) => o.id === activeOrgId);
    if (org) {
      setName(org.name);
    }
  }, [activeOrgId, orgs]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrgId) return;
    setLoading(true);
    setMessage(null);
    try {
      await updateDoc(doc(firestore, 'organizations', activeOrgId), {
        name,
        description,
        updatedAt: new Date()
      });
      setMessage('Organization updated.');
    } finally {
      setLoading(false);
    }
  }

  if (!activeOrgId) {
    return <p className="px-6 py-10 text-sm text-slate-500">Select an organization to manage settings.</p>;
  }

  return (
    <div className="space-y-8 px-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Organization settings</h1>
        <p className="text-sm text-slate-600">Update organization profile information.</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label className="text-sm font-medium text-slate-700">Name</label>
          <input
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700">Description</label>
          <textarea
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving…' : 'Save changes'}
        </Button>
        {message && <p className="text-sm text-green-600">{message}</p>}
      </form>
    </div>
  );
}
