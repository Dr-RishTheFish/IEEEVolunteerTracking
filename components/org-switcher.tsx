'use client';

import { Listbox, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { useActiveOrg } from '@/hooks/useActiveOrg';

export function OrgSwitcher() {
  const { activeOrgId, setActiveOrgId, orgs, loading } = useActiveOrg();

  if (loading) {
    return <div className="text-sm text-slate-500">Loading organizations…</div>;
  }

  if (!orgs.length) {
    return <div className="text-sm text-slate-500">Join or create an organization to begin.</div>;
  }

  const active = orgs.find((org) => org.id === activeOrgId) ?? orgs[0];

  return (
    <Listbox value={active.id} onChange={(value) => setActiveOrgId(value)}>
      <div className="relative w-72">
        <Listbox.Button className="w-full rounded-md border border-slate-200 bg-white px-4 py-2 text-left shadow-sm focus:border-brand focus:outline-none">
          <span className="block truncate text-sm font-medium text-slate-700">{active.name}</span>
        </Listbox.Button>
        <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
          <Listbox.Options className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg">
            {orgs.map((org) => (
              <Listbox.Option
                key={org.id}
                value={org.id}
                className={({ active }) =>
                  `${
                    active ? 'bg-brand text-white' : 'text-slate-700'
                  } relative cursor-pointer select-none px-4 py-2 text-sm`
                }
              >
                {org.name}
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </Transition>
      </div>
    </Listbox>
  );
}
