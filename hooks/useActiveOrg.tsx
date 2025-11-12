'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, firestore } from '@/lib/firebase/client';

type ActiveOrgContextValue = {
  activeOrgId: string | null;
  setActiveOrgId: (orgId: string) => void;
  orgs: { id: string; name: string }[];
  loading: boolean;
};

const ActiveOrgContext = createContext<ActiveOrgContextValue | undefined>(undefined);

export function ActiveOrgProvider({ children }: { children: ReactNode }) {
  const [user] = useAuthState(auth);
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchOrgs() {
      if (!user) {
        setOrgs([]);
        setActiveOrgIdState(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const userDoc = await getDoc(doc(firestore, 'users', user.uid));
      const data = userDoc.data();
      const orgIds = (data?.orgIds ?? []) as string[];
      const orgEntries: { id: string; name: string }[] = [];
      for (const orgId of orgIds) {
        const orgDoc = await getDoc(doc(firestore, 'organizations', orgId));
        if (orgDoc.exists()) {
          const orgData = orgDoc.data();
          orgEntries.push({ id: orgDoc.id, name: (orgData?.name as string) ?? 'Unknown' });
        }
      }
      setOrgs(orgEntries);
      setActiveOrgIdState((prev) => prev ?? orgEntries[0]?.id ?? null);
      setLoading(false);
    }
    fetchOrgs();
  }, [user]);

  return (
    <ActiveOrgContext.Provider
      value={{
        activeOrgId,
        setActiveOrgId: setActiveOrgIdState,
        orgs,
        loading
      }}
    >
      {children}
    </ActiveOrgContext.Provider>
  );
}

export function useActiveOrg() {
  const ctx = useContext(ActiveOrgContext);
  if (!ctx) {
    throw new Error('useActiveOrg must be used within ActiveOrgProvider');
  }
  return ctx;
}
