'use client';

import { useEffect, useState } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { addDoc, arrayUnion, collection, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, firestore } from '@/lib/firebase/client';
import { Button } from '@/components/ui/button';
import { useActiveOrg } from '@/hooks/useActiveOrg';

export default function OrganizationsPage() {
  const { setActiveOrgId } = useActiveOrg();
  const [user] = useAuthState(auth);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [orgs, setOrgs] = useState<{ id: string; name: string; description?: string }[]>([]);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(collection(firestore, 'organizations'), (snapshot) => {
      const next = snapshot.docs
        .filter((doc) => doc.data().ownerId === user.uid)
        .map((doc) => ({ id: doc.id, name: doc.data().name as string, description: doc.data().description as string | undefined }));
      setOrgs(next);
    });
    return () => unsub();
  }, [user]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const ref = await addDoc(collection(firestore, 'organizations'), {
        name,
        description,
        ownerId: user.uid,
        memberCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(firestore, 'memberships', `${user.uid}_${ref.id}`), {
        userId: user.uid,
        orgId: ref.id,
        role: 'ORG_ADMIN',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await updateDoc(doc(firestore, 'users', user.uid), {
        orgIds: arrayUnion(ref.id),
        updatedAt: serverTimestamp()
      });
      setActiveOrgId(ref.id);
      setName('');
      setDescription('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8 px-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Organizations</h1>
        <p className="text-sm text-slate-600">Create and manage the organizations you belong to.</p>
      </div>
      <form onSubmit={handleCreate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label className="text-sm font-medium text-slate-700" htmlFor="name">
            Organization name
          </label>
          <input
            id="name"
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700" htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 focus:border-brand focus:outline-none"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={loading || !user}>
          {loading ? 'Creating…' : 'Create organization'}
        </Button>
      </form>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-900">Your organizations</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {orgs.map((org) => (
            <li key={org.id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">{org.name}</h3>
              {org.description && <p className="mt-2 text-sm text-slate-600">{org.description}</p>}
              <Button className="mt-4" variant="secondary" onClick={() => setActiveOrgId(org.id)}>
                Switch
              </Button>
            </li>
          ))}
          {orgs.length === 0 && <p className="text-sm text-slate-500">No organizations yet.</p>}
        </ul>
      </section>
    </div>
  );
}
