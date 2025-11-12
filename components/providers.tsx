'use client';

import { ReactNode } from 'react';
import { ActiveOrgProvider } from '@/hooks/useActiveOrg';

export function Providers({ children }: { children: ReactNode }) {
  return <ActiveOrgProvider>{children}</ActiveOrgProvider>;
}
