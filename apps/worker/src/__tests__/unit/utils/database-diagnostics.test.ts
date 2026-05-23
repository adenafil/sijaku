import { describe, expect, test } from 'bun:test';
import { getMaskedDatabaseIdentity } from '../../../utils/database-diagnostics.js';

describe('database diagnostics', () => {
  test('extracts safe database identity details without credentials', () => {
    expect(
      getMaskedDatabaseIdentity('mysql://user:secret@db.internal:3307/sijaku_dev'),
    ).toEqual({
      protocol: 'mysql',
      host: 'db.internal',
      port: '3307',
      database: 'sijaku_dev',
    });
  });

  test('falls back gracefully when DATABASE_URL is invalid', () => {
    expect(getMaskedDatabaseIdentity('not-a-url')).toEqual({
      protocol: 'unknown',
      host: 'unknown',
      port: 'unknown',
      database: 'unknown',
    });
  });
});
