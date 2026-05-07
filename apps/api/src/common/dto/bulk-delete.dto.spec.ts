import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { BulkDeleteDto } from './bulk-delete.dto';

describe('BulkDeleteDto', () => {
  it('normalizes ids by trimming, removing blanks, and deduplicating', () => {
    const dto = plainToInstance(BulkDeleteDto, {
      ids: ['  one  ', 'two', 'one', '   ', 'three'],
    });

    expect(dto.ids).toEqual(['one', 'two', 'three']);
  });

  it('fails validation when ids is empty', async () => {
    const dto = plainToInstance(BulkDeleteDto, { ids: ['   '] });

    const errors = await validate(dto);

    expect(errors).toHaveLength(1);
    expect(errors[0]?.constraints).toMatchObject({
      arrayMinSize: expect.any(String),
    });
  });
});
