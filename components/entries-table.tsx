'use client';

import { ColumnDef, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { format } from 'date-fns';
import { useMemo } from 'react';
import { formatDuration } from '@/lib/utils';

export type EntriesTableRow = {
  id: string;
  start: Date;
  end?: Date | null;
  durationMinutes?: number | null;
  note?: string | null;
};

const columns: ColumnDef<EntriesTableRow>[] = [
  {
    header: 'Start',
    accessorKey: 'start',
    cell: ({ getValue }) => format(getValue<Date>(), 'PPpp')
  },
  {
    header: 'End',
    accessorKey: 'end',
    cell: ({ getValue }) => {
      const value = getValue<Date | null | undefined>();
      return value ? format(value, 'PPpp') : '—';
    }
  },
  {
    header: 'Duration',
    accessorKey: 'durationMinutes',
    cell: ({ getValue }) => {
      const value = getValue<number | null | undefined>();
      return value ? formatDuration(value) : '—';
    }
  },
  {
    header: 'Notes',
    accessorKey: 'note',
    cell: ({ getValue }) => getValue<string | undefined>() ?? '—'
  }
];

export function EntriesTable({ entries }: { entries: EntriesTableRow[] }) {
  const data = useMemo(() => entries, [entries]);
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 shadow-sm">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th key={header.id} className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white text-sm">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50">
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-3 text-slate-700">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
          {entries.length === 0 && (
            <tr>
              <td className="px-4 py-6 text-center text-sm text-slate-500" colSpan={columns.length}>
                No entries yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
