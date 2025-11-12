'use client';

import { utils, writeFileXLSX } from 'xlsx';
import { Button } from './ui/button';

export function ExportButton({
  filename,
  rows,
  disabled
}: {
  filename: string;
  rows: Record<string, unknown>[];
  disabled?: boolean;
}) {
  function handleExport() {
    const sheet = utils.json_to_sheet(rows);
    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, sheet, 'Entries');
    writeFileXLSX(workbook, filename);
  }

  return (
    <Button onClick={handleExport} variant="secondary" disabled={disabled}>
      Export XLSX
    </Button>
  );
}
