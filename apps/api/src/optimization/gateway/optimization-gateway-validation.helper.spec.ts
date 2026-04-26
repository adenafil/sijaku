import 'reflect-metadata';
import { Type } from 'class-transformer';
import {
  IsString,
  ValidateNested,
} from 'class-validator';
import {
  formatValidationErrors,
  validateDto,
} from './optimization-gateway-validation.helper';

class NestedPayload {
  @IsString()
  name: string;
}

class TestPayload {
  @ValidateNested()
  @Type(() => NestedPayload)
  nested: NestedPayload;
}

describe('optimization gateway validation helper', () => {
  it('formats nested validation paths', () => {
    expect(
      formatValidationErrors([
        {
          property: 'nested',
          children: [
            {
              property: 'name',
              constraints: { isString: 'name must be a string' },
              children: [],
            },
          ],
        },
      ]),
    ).toBe('nested.name: name must be a string');
  });

  it('rejects invalid unknown payloads', async () => {
    const result = await validateDto(TestPayload, { nested: { name: 1 } });

    expect(result.data).toBeUndefined();
    expect(result.error).toContain('nested.name');
  });

  it('returns dto data for valid payloads', async () => {
    const result = await validateDto(TestPayload, {
      nested: { name: 'valid' },
    });

    expect(result.error).toBeUndefined();
    expect(result.data).toBeInstanceOf(TestPayload);
  });
});
