import { readFileSync } from 'fs';
import { resolve } from 'path';

import * as XLSX from 'xlsx';

describe('room import sample files', () => {
  const csvPath = resolve(__dirname, '../../../../../ruangan.csv');
  const xlsxPath = resolve(__dirname, '../../../../../ruangan.xlsx');
  const expectedHeaders = ['Code', 'Name', 'Type', 'Capacity', 'Location'];

  it('keeps the CSV sample aligned with the official template headers', () => {
    const csv = readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
    const [headerLine] = csv.split(/\r?\n/);

    expect(headerLine.split(';')).toEqual(expectedHeaders);
  });

  it('keeps the XLSX sample aligned with the official template headers', () => {
    const workbook = XLSX.readFile(xlsxPath);
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]!];
    const [headerRow] = XLSX.utils.sheet_to_json(firstSheet, { header: 1 }) as string[][];

    expect(headerRow).toEqual(expectedHeaders);
  });
});
