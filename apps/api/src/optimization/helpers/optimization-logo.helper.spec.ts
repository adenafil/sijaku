import { resolveUisiLogoDataUri } from './optimization-logo.helper';

describe('optimization logo helper', () => {
  it('returns the first readable logo candidate as a data URI', async () => {
    const readFile = jest
      .fn()
      .mockRejectedValueOnce(new Error('missing'))
      .mockResolvedValueOnce(Buffer.from('logo'));

    await expect(
      resolveUisiLogoDataUri({ cwd: '/app', readFile }),
    ).resolves.toBe('data:image/png;base64,bG9nbw==');
    expect(readFile).toHaveBeenCalledTimes(2);
  });

  it('returns null when no logo candidate is readable', async () => {
    const readFile = jest.fn().mockRejectedValue(new Error('missing'));

    await expect(
      resolveUisiLogoDataUri({ cwd: '/app', readFile }),
    ).resolves.toBeNull();
    expect(readFile).toHaveBeenCalledTimes(3);
  });
});
