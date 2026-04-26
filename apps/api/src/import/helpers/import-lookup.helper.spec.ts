import {
  buildLookupMap,
  findProgramStudi,
  getRequiredField,
} from './import-lookup.helper';

describe('import lookup helper', () => {
  const prodi = [
    { id: 'prodi-1', code: 'IF', name: 'Informatika' },
    { id: 'prodi-2', code: 'SI', name: 'Sistem Informasi' },
  ];

  it('builds lookup keys from name and code', () => {
    const lookup = buildLookupMap(prodi);

    expect(lookup.get('informatika')).toEqual(prodi[0]);
    expect(lookup.get('if')).toEqual(prodi[0]);
  });

  it('finds program studi by direct and fuzzy matching', () => {
    const lookup = buildLookupMap(prodi);

    expect(findProgramStudi(lookup, 'IF')).toEqual(prodi[0]);
    expect(findProgramStudi(lookup, 'Prodi Informatika')).toEqual(prodi[0]);
    expect(findProgramStudi(lookup, 'Sistem')).toEqual(prodi[1]);
  });

  it('returns null for unknown program studi', () => {
    expect(findProgramStudi(buildLookupMap(prodi), 'Manajemen')).toBeNull();
  });

  it('reads required fields using aliases', () => {
    expect(getRequiredField({ Code: 'MK001' }, 'code is required', 'code', 'Code')).toBe(
      'MK001',
    );
  });

  it('throws when required fields are missing', () => {
    expect(() => getRequiredField({}, 'code is required', 'code', 'Code')).toThrow(
      'code is required',
    );
  });
});
