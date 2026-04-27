import {
  removeClientSubscription,
  subscribeClientToOptimization,
  unsubscribeClientFromOptimization,
} from './optimization-gateway-subscription.helper';

describe('optimization gateway subscription helper', () => {
  it('joins the expected room and stores the subscription', () => {
    const subscriptions = new Map<string, string>();
    const client = { id: 'client-1', join: jest.fn() };

    subscribeClientToOptimization(subscriptions, client as any, 'opt-1');

    expect(client.join).toHaveBeenCalledWith('optimization:opt-1');
    expect(subscriptions.get('client-1')).toBe('opt-1');
  });

  it('leaves the expected room and deletes the subscription', () => {
    const subscriptions = new Map([['client-1', 'opt-1']]);
    const client = { id: 'client-1', leave: jest.fn() };

    unsubscribeClientFromOptimization(subscriptions, client as any, 'opt-1');

    expect(client.leave).toHaveBeenCalledWith('optimization:opt-1');
    expect(subscriptions.has('client-1')).toBe(false);
  });

  it('removes a disconnected client subscription', () => {
    const subscriptions = new Map([['client-1', 'opt-1']]);

    removeClientSubscription(subscriptions, 'client-1');

    expect(subscriptions.has('client-1')).toBe(false);
  });
});
