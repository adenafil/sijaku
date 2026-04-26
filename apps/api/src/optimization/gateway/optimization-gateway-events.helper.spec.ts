import {
  buildGatewayError,
  optimizationRoom,
  shouldThrottleBroadcast,
} from './optimization-gateway-events.helper';

describe('optimization gateway events helper', () => {
  it('builds optimization room names', () => {
    expect(optimizationRoom('opt-1')).toBe('optimization:opt-1');
  });

  it('builds gateway error payloads', () => {
    expect(buildGatewayError('failed')).toEqual({
      error: true,
      message: 'failed',
    });
  });

  it('detects throttled broadcasts', () => {
    expect(shouldThrottleBroadcast(1000, 1200, 500)).toBe(true);
    expect(shouldThrottleBroadcast(1000, 1600, 500)).toBe(false);
    expect(shouldThrottleBroadcast(undefined, 1600, 500)).toBe(false);
  });
});
