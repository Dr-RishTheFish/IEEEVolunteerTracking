'use client';

import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { auth, firestore } from '@/lib/firebase/client';
import { useActiveOrg } from './useActiveOrg';

export type Role = 'MEMBER' | 'ORG_ADMIN' | 'SUPER_ADMIN' | null;

export function useRole() {
  const { activeOrgId } = useActiveOrg();
  const [role, setRole] = useState<Role>(null);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !activeOrgId) {
      setRole(null);
      return;
    }
    const membershipId = `${user.uid}_${activeOrgId}`;
    const unsub = onSnapshot(doc(firestore, 'memberships', membershipId), (snapshot) => {
      const data = snapshot.data();
      setRole((data?.role as Role) ?? null);
    });
    return () => unsub();
  }, [activeOrgId]);

  return role;
}
