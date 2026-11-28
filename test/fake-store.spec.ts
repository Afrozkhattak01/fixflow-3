import { INestApplication } from '@nestjs/common';
import { FIXFLOW_STORE } from '../src/storage/store.interface';
import { InMemoryStore } from '../src/storage/in-memory.store';
import { FakeStore } from './fake.store';
import { Api, PW, makeApp, reseed } from './helpers';

/**
 * Storage replacement demo: the FIXFLOW_STORE binding is swapped for FakeStore at the module
 * level. No service, controller or guard is edited; the same business rules run on top of it.
 */
describe('FIXFLOW_STORE can be replaced without touching business services', () => {
  let app: INestApplication;
  const fake = new FakeStore();
  beforeAll(async () => { app = await makeApp((b) => b.overrideProvider(FIXFLOW_STORE).useValue(fake)); });
  afterAll(() => app.close());

  it('injects the fake implementation instead of InMemoryStore', () => {
    const injected = app.get(FIXFLOW_STORE, { strict: false });
    expect(injected).toBe(fake);
    expect(injected).not.toBeInstanceOf(InMemoryStore);
  });

  it('runs register -> login -> categories -> request workflow on the fake', async () => {
    reseed(app); // SeedService also only depends on the token
    const api = new Api(app);
    const before = fake.calls;
    const { token } = await api.register('fake@example.com');
    const cats = await api.http().get('/api/categories').set({ Authorization: `Bearer ${token}` }).expect(200);
    expect(cats.body.data).toHaveLength(4);
    const created = await api.newRequest(token).expect(201);
    expect(created.body.data.status).toBe('OPEN');
    const disp = await api.login('dispatcher@fixflow.test', PW);
    await api.act(disp, created.body.data.id, 'assign', { technicianId: 3 }).expect(200);
    await api.act(disp, created.body.data.id, 'assign', { technicianId: 3 }).expect(409);
    expect(fake.calls).toBeGreaterThan(before + 10); // proves the fake served the traffic
  });
});
