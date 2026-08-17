import { DayOfWeek } from '@sijaku/database';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IntegrationSchedulesQueryDto } from './integration.dto';

describe('IntegrationSchedulesQueryDto', () => {
  it.each([
    ['sunday', DayOfWeek.SUNDAY],
    ['Sunday', DayOfWeek.SUNDAY],
    ['SUNDAY', DayOfWeek.SUNDAY],
  ])('normalizes the day query value %s', async (value, expected) => {
    const dto = plainToInstance(IntegrationSchedulesQueryDto, { day: value });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.day).toBe(expected);
  });

  it('rejects an invalid day query value', async () => {
    const dto = plainToInstance(IntegrationSchedulesQueryDto, {
      day: 'holiday',
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
  });
});
