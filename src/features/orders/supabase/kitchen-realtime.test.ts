import { expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({
  on: vi.fn(),
  subscribe: vi.fn(),
  removeChannel: vi.fn(),
  channel: vi.fn(),
}));
vi.mock('@/lib/supabase', () => ({ supabase: fake }));
import { subscribeKitchenTickets } from './kitchen-realtime';
it('does not reuse an SDK channel while its asynchronous removal is pending', async () => {
  const { createClient } = await vi.importActual<
    typeof import('@supabase/supabase-js')
  >('@supabase/supabase-js');
  const client = createClient('http://127.0.0.1:9', 'public-test-key', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  vi.spyOn(client.realtime, 'connect').mockImplementation(() => {});
  fake.channel.mockImplementation((name: string) => client.channel(name));
  fake.removeChannel.mockImplementation(() => new Promise(() => {}));
  const access = {
    storeId: 'store',
    userId: 'user',
    role: 'kitchen' as const,
    storeName: 'Krunch',
  };
  const stop = subscribeKitchenTickets(
    access,
    () => {},
    () => {},
  );
  stop();
  expect(() =>
    subscribeKitchenTickets(
      access,
      () => {},
      () => {},
    ),
  ).not.toThrow();
  void client.removeAllChannels();
  fake.channel.mockReset();
  fake.removeChannel.mockReset();
});
it('filters by store, catches up every subscription and removes its channel', () => {
  const channel = { on: fake.on, subscribe: fake.subscribe };
  fake.channel.mockReturnValue(channel);
  fake.on.mockReturnValue(channel);
  fake.subscribe.mockReturnValue(channel);
  const change = vi.fn(),
    status = vi.fn();
  const stop = subscribeKitchenTickets(
    { storeId: 'store', userId: 'user', role: 'kitchen', storeName: 'Krunch' },
    change,
    status,
  );
  expect(fake.on.mock.calls[0][1]).toMatchObject({
    event: 'INSERT',
    schema: 'public',
    table: 'kitchen_tickets',
    filter: 'store_id=eq.store',
  });
  const event = fake.on.mock.calls[0][2] as () => void;
  const subscribed = fake.subscribe.mock.calls[0][0] as (value: string) => void;
  subscribed('SUBSCRIBED');
  subscribed('SUBSCRIBED');
  event();
  expect(change).toHaveBeenCalledTimes(3);
  expect(status).toHaveBeenLastCalledWith('live');
  subscribed('CHANNEL_ERROR');
  expect(status).toHaveBeenLastCalledWith('interrupted');
  stop();
  event();
  subscribed('SUBSCRIBED');
  expect(change).toHaveBeenCalledTimes(3);
  expect(fake.removeChannel).toHaveBeenCalledWith(channel);
});
