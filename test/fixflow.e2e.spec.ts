import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Api, NOTE, PW, auth, makeApp, reseed } from './helpers';

// Seeded ids: users alice=1 bob=2 tech1=3 tech2=4 tech3=5 dispatcher=6 ; categories Electrical=1 Plumbing=2 IT=3 Furniture=4
describe('FixFlow API', () => {
  let app: INestApplication;
  let api: Api;
  let alice: string, bob: string, tech1: string, tech2: string, tech3: string, disp: string;

  beforeAll(async () => { app = await makeApp(); api = new Api(app); });
  afterAll(() => app.close());
  beforeEach(async () => {
    reseed(app);
    [alice, bob, tech1, tech2, tech3, disp] = await Promise.all(
      ['alice', 'bob', 'tech1', 'tech2', 'tech3', 'dispatcher'].map((n) => api.login(`${n}@fixflow.test`)),
    );
  });

  describe('1. Accounts, authentication, authorization', () => {
    it('registers a requester, normalizes the email, never returns password data', async () => {
      const r = await api.http().post('/api/auth/register').send({ fullName: '  Carl Client ', email: '  Carl@Example.COM ', password: PW }).expect(201);
      expect(r.body.success).toBe(true);
      expect(r.body.data).toMatchObject({ fullName: 'Carl Client', email: 'carl@example.com', role: 'REQUESTER' });
      expect(JSON.stringify(r.body)).not.toMatch(/password|hash/i);
    });
    it('rejects a duplicate email (case/space variants) with 409', async () => {
      await api.http().post('/api/auth/register').send({ fullName: 'Dup One', email: 'dup@example.com', password: PW }).expect(201);
      await api.http().post('/api/auth/register').send({ fullName: 'Dup Two', email: ' DUP@example.com ', password: PW }).expect(409);
    });
    it('rejects role escalation and other unknown fields with 400', async () => {
      const base = { fullName: 'Evil User', email: 'evil@example.com', password: PW };
      await api.http().post('/api/auth/register').send({ ...base, role: 'DISPATCHER' }).expect(400);
      await api.http().post('/api/auth/register').send({ ...base, id: 99 }).expect(400);
    });
    it('rejects weak passwords and short names with 400', async () => {
      const base = { fullName: 'Good Name', email: 'w@example.com' };
      await api.http().post('/api/auth/register').send({ ...base, password: 'short1' }).expect(400);
      await api.http().post('/api/auth/register').send({ ...base, password: 'allletters' }).expect(400);
      await api.http().post('/api/auth/register').send({ ...base, password: '12345678' }).expect(400);
      await api.http().post('/api/auth/register').send({ ...base, fullName: 'ab', password: PW }).expect(400);
    });
    it('logs in with valid credentials; rejects wrong password / unknown user with 401', async () => {
      const ok = await api.http().post('/api/auth/login').send({ email: 'ALICE@fixflow.test', password: PW }).expect(200);
      expect(ok.body.data.accessToken).toEqual(expect.any(String));
      expect(JSON.stringify(ok.body)).not.toMatch(/passwordHash/);
      await api.http().post('/api/auth/login').send({ email: 'alice@fixflow.test', password: 'Wrong12345' }).expect(401);
      await api.http().post('/api/auth/login').send({ email: 'nobody@fixflow.test', password: PW }).expect(401);
    });
    it('rejects missing, malformed, invalid and expired tokens with 401', async () => {
      await api.http().get('/api/categories').expect(401);
      await api.http().get('/api/categories').set('Authorization', 'Bearer not.a.jwt').expect(401);
      await api.http().get('/api/categories').set('Authorization', 'Basic abc').expect(401);
      const jwt = app.get(JwtService, { strict: false });
      const expired = await jwt.signAsync({ sub: 1, role: 'REQUESTER' }, { expiresIn: '-10s' });
      await api.http().get('/api/categories').set(auth(expired)).expect(401);
      const forged = await jwt.signAsync({ sub: 1, role: 'DISPATCHER' }, { secret: 'some-other-secret' });
      await api.http().get('/api/categories').set(auth(forged)).expect(401);
    });
    it('enforces roles (403) and ownership (403) separately', async () => {
      await api.http().post('/api/requests').set(auth(disp)).send({}).expect(403); // dispatcher cannot impersonate a requester
      await api.http().post('/api/requests').set(auth(tech1)).send({}).expect(403);
      await api.http().post('/api/categories').set(auth(alice)).send({}).expect(403);
      await api.act(alice, 1, 'assign', { technicianId: 3 }).expect(403);
      await api.act(tech1, 1, 'assign', { technicianId: 3 }).expect(403);
      await api.act(disp, 2, 'start').expect(403); // dispatcher cannot do technician work
      await api.act(tech2, 4, 'close').expect(403); // technician cannot close
      await api.http().get('/api/reports/technicians').set(auth(alice)).expect(403);
      // valid role, wrong owner:
      await api.http().get('/api/requests/1').set(auth(bob)).expect(403);
      await api.http().patch('/api/requests/1').set(auth(bob)).send({ room: '9' }).expect(403);
      await api.act(bob, 1, 'cancel').expect(403);
      await api.http().get('/api/requests/1').set(auth(tech1)).expect(403); // unassigned technician
      await api.http().get('/api/requests/9999').set(auth(alice)).expect(404);
    });
  });

  describe('2. Catalog, search, pagination', () => {
    it('lists active categories to any authenticated user; dispatcher manages them', async () => {
      const list = await api.http().get('/api/categories').set(auth(alice)).expect(200);
      expect(list.body.data.map((c: any) => c.name)).toEqual(['Electrical', 'Plumbing', 'IT Support', 'Furniture']);
      const body = { name: 'Landscaping', description: 'Gardens, lawns and outdoor areas of the campus' };
      const created = await api.http().post('/api/categories').set(auth(disp)).send(body).expect(201);
      expect(created.body.data.active).toBe(true);
      await api.http().post('/api/categories').set(auth(disp)).send({ ...body, name: 'landscaping' }).expect(409);
      await api.http().post('/api/categories').set(auth(disp)).send({ ...body, description: 'short' }).expect(400);
      await api.http().post('/api/categories').set(auth(disp)).send({ ...body, name: 'Other', active: 'yes' }).expect(400);
      await api.http().patch(`/api/categories/${created.body.data.id}`).set(auth(disp)).send({}).expect(400);
      await api.http().patch('/api/categories/abc').set(auth(disp)).send({ active: false }).expect(400);
      await api.http().patch('/api/categories/999').set(auth(disp)).send({ active: false }).expect(404);
    });
    it('deactivation blocks new requests but keeps history', async () => {
      await api.http().patch('/api/categories/4').set(auth(disp)).send({ active: false }).expect(200);
      const list = await api.http().get('/api/categories').set(auth(alice)).expect(200);
      expect(list.body.data.map((c: any) => c.id)).not.toContain(4);
      await api.newRequest(alice, { categoryId: 4 }).expect(409);
      const old = await api.http().get('/api/requests?categoryId=4').set(auth(alice)).expect(200);
      expect(old.body.data.pagination.totalItems).toBe(1); // seeded Furniture request still visible
    });
    it('scopes lists by role BEFORE totals/pagination', async () => {
      const total = async (t: string, qs = '') => (await api.http().get(`/api/requests${qs}`).set(auth(t)).expect(200)).body.data.pagination.totalItems;
      expect(await total(disp)).toBe(7);
      expect(await total(alice)).toBe(4);
      expect(await total(bob)).toBe(3);
      expect(await total(tech2)).toBe(3);
      expect(await total(tech3)).toBe(0);
    });
    it('combines case-insensitive search + filters + pagination, newest first with id tie-break', async () => {
      const q = async (qs: string) => (await api.http().get(`/api/requests?${qs}`).set(auth(disp)).expect(200)).body.data;
      expect((await q('search=PIPE')).items.map((r: any) => r.id)).toEqual([2]);
      expect((await q('search=%20wi-fi%20')).items.map((r: any) => r.id)).toEqual([3]);
      expect((await q('status=OPEN&priority=HIGH')).items.map((r: any) => r.id)).toEqual([1]);
      expect((await q('categoryId=4&status=CLOSED')).items.map((r: any) => r.id)).toEqual([4]);
      expect((await q('categoryId=4&status=OPEN')).pagination.totalItems).toBe(0);
      const p1 = await q('limit=3');
      expect(p1.items.map((r: any) => r.id)).toEqual([7, 6, 5]);
      expect(p1.pagination).toEqual({ page: 1, limit: 3, totalItems: 7, totalPages: 3 });
      expect((await q('limit=3&page=3')).items.map((r: any) => r.id)).toEqual([1]);
      expect((await q('')).pagination).toMatchObject({ page: 1, limit: 10 });
      // tie-break: two requests created in the same millisecond come back highest id first
      const jan = await api.newRequest(alice); const feb = await api.newRequest(alice);
      const ids = (await q('limit=2')).items.map((r: any) => r.id);
      expect(ids).toEqual([feb.body.data.id, jan.body.data.id]);
    });
    it('rejects invalid pagination, enums and unknown query params with 400', async () => {
      for (const qs of ['page=0', 'limit=0', 'limit=51', 'limit=1.5', 'page=abc', 'page=1e1', 'page=-1', 'limit=', 'status=DONE', 'priority=URGENT', 'categoryId=0', 'categoryId=x', 'bogus=1', 'page=1&page=2']) {
        await api.http().get(`/api/requests?${qs}`).set(auth(disp)).expect(400);
      }
    });
    it('details endpoint returns request, assignment and chronological history; malformed ids are 400', async () => {
      const d = await api.details(alice, 3);
      expect(d.request.id).toBe(3);
      expect(d.assignment).toMatchObject({ technicianId: 3, endedAt: null });
      expect(d.history.map((h: any) => `${h.oldStatus}>${h.newStatus}`)).toEqual(['null>OPEN', 'OPEN>ASSIGNED', 'ASSIGNED>IN_PROGRESS', 'IN_PROGRESS>RESOLVED']);
      for (const bad of ['abc', '1.5', '0', '-1', '1e3']) await api.http().get(`/api/requests/${bad}`).set(auth(alice)).expect(400);
    });
    it('seeding resets data and keeps ids stable', async () => {
      await api.newRequest(alice).expect(201);
      reseed(app);
      alice = await api.login('alice@fixflow.test');
      const r = await api.http().get('/api/requests').set(auth(alice)).expect(200);
      expect(r.body.data.pagination.totalItems).toBe(4);
      const created = await api.newRequest(alice).expect(201);
      expect(created.body.data.id).toBe(8);
    });
  });

  describe('3. Request and dispatch workflow', () => {
    it('creates a request: server-owned fields, creation history event, validation', async () => {
      const r = await api.newRequest(alice, { title: '  Light broken  ' }).expect(201);
      expect(r.body.data).toMatchObject({ status: 'OPEN', requesterId: 1, title: 'Light broken', assignedTechnicianId: null });
      const d = await api.details(alice, r.body.data.id);
      expect(d.history).toHaveLength(1);
      expect(d.history[0]).toMatchObject({ oldStatus: null, newStatus: 'OPEN', actorId: 1 });
      await api.newRequest(alice, { description: 'too short' }).expect(400);
      await api.newRequest(alice, { title: '     ' }).expect(400);
      await api.newRequest(alice, { priority: 'URGENT' }).expect(400);
      await api.newRequest(alice, { categoryId: '1' }).expect(400);
      await api.newRequest(alice, { categoryId: 0 }).expect(400);
      await api.newRequest(alice, { status: 'CLOSED' }).expect(400);
      await api.newRequest(alice, { requesterId: 2 }).expect(400);
      await api.newRequest(alice, { categoryId: 999 }).expect(404);
    });
    it('rejects a sixth active request; closed/cancelled ones do not count', async () => {
      await api.newRequest(alice).expect(201); // alice already has 3 active -> 4
      await api.newRequest(alice).expect(201); // 5
      await api.newRequest(alice).expect(409);
      await api.act(alice, 1, 'cancel').expect(200); // frees a slot
      await api.newRequest(alice).expect(201);
    });
    it('edits only while OPEN; validates updates; protects server fields', async () => {
      const ok = await api.http().patch('/api/requests/1').set(auth(alice)).send({ room: ' B-102 ', priority: 'LOW' }).expect(200);
      expect(ok.body.data).toMatchObject({ room: 'B-102', priority: 'LOW', status: 'OPEN', requesterId: 1 });
      await api.http().patch('/api/requests/1').set(auth(alice)).send({}).expect(400);
      await api.http().patch('/api/requests/1').set(auth(alice)).send({ description: 'short' }).expect(400);
      await api.http().patch('/api/requests/1').set(auth(alice)).send({ room: null }).expect(400);
      for (const f of [{ status: 'CLOSED' }, { requesterId: 2 }, { assignedTechnicianId: 3 }, { createdAt: 'x' }, { history: [] }]) {
        await api.http().patch('/api/requests/1').set(auth(alice)).send(f).expect(400);
      }
      await api.http().patch('/api/requests/2').set(auth(alice)).send({ room: 'X' }).expect(409); // ASSIGNED
      await api.act(alice, 2, 'cancel').expect(409);
    });
    it('rejects wrong-role, unsupported-category and unknown-technician assignments', async () => {
      await api.act(disp, 1, 'assign', { technicianId: 4 }).expect(409); // tech2 does not support Electrical
      await api.act(disp, 1, 'assign', { technicianId: 999 }).expect(404);
      await api.act(disp, 1, 'assign', { technicianId: 1 }).expect(404); // user 1 is a requester
      await api.act(disp, 1, 'assign', { technicianId: '3' }).expect(400);
      await api.act(disp, 1, 'assign', {}).expect(400);
      await api.act(disp, 2, 'assign', { technicianId: 4 }).expect(409); // already ASSIGNED
      expect((await api.details(disp, 1)).history).toHaveLength(1);
    });
    it('rejects the fourth concurrent job for one technician', async () => {
      const ids: number[] = [];
      for (let i = 0; i < 4; i++) ids.push((await api.newRequest(bob, { title: `Electrical fault ${i}` })).body.data?.id);
      // bob has 2 seeded active requests -> only 3 new ones fit under the limit of 5
      expect(ids.filter(Boolean)).toHaveLength(3);
      const [a, b, c] = ids;
      for (const id of [a, b, c]) await api.act(disp, id, 'assign', { technicianId: 5 }).expect(200);
      await api.act(bob, a, 'cancel').expect(409);
      const extra = await api.newRequest(alice).expect(201);
      const full = await api.act(disp, extra.body.data.id, 'assign', { technicianId: 5 }).expect(409);
      expect(full.body.message).toMatch(/already has 3/);
      expect((await api.details(disp, extra.body.data.id)).history).toHaveLength(1);
      await api.act(tech3, a, 'start').expect(200); // IN_PROGRESS still counts
      await api.act(disp, extra.body.data.id, 'assign', { technicianId: 5 }).expect(409);
      await api.act(tech3, a, 'resolve', { resolutionNote: NOTE }).expect(200); // RESOLVED frees capacity
      await api.act(disp, extra.body.data.id, 'assign', { technicianId: 5 }).expect(200);
    });
    it('enforces transition rules, assigned-technician rule and resolution-note rules', async () => {
      await api.act(tech1, 1, 'start').expect(403); // not assigned (OPEN)
      await api.act(disp, 1, 'assign', { technicianId: 3 }).expect(200);
      await api.act(tech1, 1, 'resolve', { resolutionNote: NOTE }).expect(409); // completion before starting
      await api.act(tech3, 1, 'start').expect(403); // other technician
      await api.act(tech3, 1, 'resolve', { resolutionNote: NOTE }).expect(403);
      await api.act(bob, 1, 'close').expect(403);
      await api.act(alice, 1, 'close').expect(409); // not RESOLVED
      await api.act(alice, 1, 'reopen', { reason: 'not resolved yet but trying' }).expect(409);
      await api.act(tech1, 1, 'start').expect(200);
      await api.act(tech1, 1, 'start').expect(409);
      await api.act(tech1, 1, 'resolve', { resolutionNote: 'too short' }).expect(400);
      await api.act(tech1, 1, 'resolve', { resolutionNote: 'x'.repeat(1001) }).expect(400);
      await api.act(tech1, 1, 'resolve', { resolutionNote: NOTE, extra: 1 }).expect(400);
      expect((await api.details(alice, 1)).request.status).toBe('IN_PROGRESS');
      await api.act(tech1, 1, 'resolve', { resolutionNote: NOTE }).expect(200);
      await api.act(tech1, 1, 'resolve', { resolutionNote: NOTE }).expect(409);
      await api.act(alice, 1, 'close').expect(200);
      for (const a of ['close', 'cancel']) await api.act(alice, 1, a).expect(409); // terminal
      await api.act(alice, 1, 'reopen', { reason: 'reopen after close' }).expect(409);
      await api.act(alice, 2 + 6, 'cancel').expect(404);
    });
    it('full lifecycle + feedback + dashboards', async () => {
      const before = (await api.http().get('/api/dashboard').set(auth(disp)).expect(200)).body.data;
      expect(before.byStatus).toMatchObject({ OPEN: 2, ASSIGNED: 1, IN_PROGRESS: 1, RESOLVED: 1, CLOSED: 1, CANCELLED: 1 });
      const r = await api.newRequest(alice, { categoryId: 3 }).expect(201); const id = r.body.data.id;
      await api.act(alice, id, 'feedback', { rating: 5 }).expect(409); // early feedback
      await api.act(disp, id, 'assign', { technicianId: 3 }).expect(200);
      await api.act(tech1, id, 'start', { note: 'On site' }).expect(200);
      await api.act(tech1, id, 'resolve', { resolutionNote: NOTE }).expect(200);
      await api.act(alice, id, 'feedback', { rating: 5 }).expect(409); // RESOLVED is not CLOSED
      await api.act(alice, id, 'close').expect(200);
      await api.act(bob, id, 'feedback', { rating: 5 }).expect(403);
      await api.act(alice, id, 'feedback', { rating: 6 }).expect(400);
      await api.act(alice, id, 'feedback', { rating: 4.5 }).expect(400);
      await api.act(alice, id, 'feedback', { rating: 5, comment: 'c'.repeat(501) }).expect(400);
      const fb = await api.act(alice, id, 'feedback', { rating: 5, comment: 'Great job' }).expect(201);
      expect(fb.body.data).toMatchObject({ rating: 5, technicianId: 3 });
      await api.act(alice, id, 'feedback', { rating: 1 }).expect(409); // duplicate
      const d = await api.details(alice, id);
      expect(d.history.map((h: any) => h.newStatus)).toEqual(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);
      expect(d.history.every((h: any) => h.actorId && h.at)).toBe(true);
      expect(d.history[2].note).toBe('On site');
      // dashboards (derived from stored data)
      const a = (await api.http().get('/api/dashboard').set(auth(alice)).expect(200)).body.data;
      expect(a.byStatus).toMatchObject({ OPEN: 1, ASSIGNED: 1, RESOLVED: 1, CLOSED: 2, CANCELLED: 0 });
      const t = (await api.http().get('/api/dashboard').set(auth(tech1)).expect(200)).body.data;
      expect(t).toMatchObject({ currentWorkload: 0, total: 2 }); expect(t.byStatus.CLOSED).toBe(1);
      const t2 = (await api.http().get('/api/dashboard').set(auth(tech2)).expect(200)).body.data;
      expect(t2.currentWorkload).toBe(2);
      const dd = (await api.http().get('/api/dashboard').set(auth(disp)).expect(200)).body.data;
      expect(dd.byStatus.CLOSED).toBe(2);
      expect(dd.byCategory.find((c: any) => c.name === 'IT Support').count).toBe(3);
      expect(dd.technicianWorkload.find((w: any) => w.technicianId === 4).currentWorkload).toBe(2);
      // technician ratings
      const rep = (await api.http().get('/api/reports/technicians').set(auth(disp)).expect(200)).body.data;
      expect(rep.find((x: any) => x.technicianId === 3)).toMatchObject({ feedbackCount: 1, averageRating: 5 });
      expect(rep.find((x: any) => x.technicianId === 4)).toMatchObject({ feedbackCount: 1, averageRating: 4 });
      expect(rep.find((x: any) => x.technicianId === 5)).toMatchObject({ feedbackCount: 0, averageRating: null });
    });
    it('reopen clears assignment, retains history, re-attributes feedback; average rounds to 2dp', async () => {
      const id = (await api.newRequest(alice, { categoryId: 1 }).expect(201)).body.data.id;
      await api.act(disp, id, 'assign', { technicianId: 3 }).expect(200);
      await api.act(tech1, id, 'start').expect(200);
      await api.act(tech1, id, 'resolve', { resolutionNote: NOTE }).expect(200);
      await api.act(alice, id, 'reopen', { reason: 'short' }).expect(400);
      await api.act(bob, id, 'reopen', { reason: 'Still leaking after repair' }).expect(403);
      await api.act(alice, id, 'reopen', { reason: 'Still broken after repair' }).expect(200);
      let d = await api.details(alice, id);
      expect(d.request).toMatchObject({ status: 'OPEN', assignedTechnicianId: null, resolutionNote: null });
      expect(d.assignment).toBeNull();
      expect(d.assignments).toHaveLength(1); expect(d.assignments[0].endReason).toBe('REOPENED');
      expect(d.history).toHaveLength(5);
      expect(d.history[4]).toMatchObject({ oldStatus: 'RESOLVED', newStatus: 'OPEN', note: 'Still broken after repair' });
      await api.act(tech1, id, 'start').expect(403); // old technician lost access
      await api.http().get(`/api/requests/${id}`).set(auth(tech1)).expect(403);
      await api.act(disp, id, 'assign', { technicianId: 5 }).expect(200);
      await api.act(tech3, id, 'start').expect(200);
      await api.act(tech3, id, 'resolve', { resolutionNote: NOTE }).expect(200);
      await api.act(alice, id, 'close').expect(200);
      await api.act(alice, id, 'feedback', { rating: 3 }).expect(201);
      d = await api.details(alice, id);
      expect(d.history).toHaveLength(9);
      const rep = (await api.http().get('/api/reports/technicians').set(auth(disp)).expect(200)).body.data;
      expect(rep.find((x: any) => x.technicianId === 5)).toMatchObject({ feedbackCount: 1, averageRating: 3 });
      expect(rep.find((x: any) => x.technicianId === 3)).toMatchObject({ feedbackCount: 0, averageRating: null });
      // 5 + 4 + 4 on tech2 => 4.33
      for (let i = 0; i < 2; i++) {
        const rid = (await api.newRequest(alice, { categoryId: 4 }).expect(201)).body.data.id;
        await api.act(disp, rid, 'assign', { technicianId: 4 }).expect(200);
        await api.act(tech2, rid, 'start').expect(200);
        await api.act(tech2, rid, 'resolve', { resolutionNote: NOTE }).expect(200);
        await api.act(alice, rid, 'close').expect(200);
        await api.act(alice, rid, 'feedback', { rating: i === 0 ? 5 : 4 }).expect(201);
      }
      const rep2 = (await api.http().get('/api/reports/technicians').set(auth(disp)).expect(200)).body.data;
      expect(rep2.find((x: any) => x.technicianId === 4)).toMatchObject({ feedbackCount: 3, averageRating: 4.33 });
    });
    it('rejects a reopen when the owner already has five active requests', async () => {
      const id = (await api.newRequest(alice).expect(201)).body.data.id;
      await api.act(disp, id, 'assign', { technicianId: 3 }).expect(200);
      await api.act(tech1, id, 'start').expect(200);
      await api.act(tech1, id, 'resolve', { resolutionNote: NOTE }).expect(200);
      await api.act(alice, 1, 'cancel').expect(200); // alice: 2,3,id active = 3
      await api.newRequest(alice).expect(201); await api.newRequest(alice).expect(201); // 5 active
      const before = await api.details(alice, id);
      await api.act(alice, id, 'reopen', { reason: 'Problem came back again' }).expect(409);
      const after = await api.details(alice, id);
      expect(after).toEqual(before); // request, assignment and history unchanged
      await api.act(alice, id, 'close').expect(200); // closing frees a slot
    });
  });

  describe('Concurrency (single-process atomic check-and-update)', () => {
    it('competing creations near the active-request limit never exceed it', async () => {
      const results = await Promise.all(Array.from({ length: 12 }, (_, i) => api.newRequest(alice, { title: `Parallel request ${i}` })));
      const codes = results.map((r) => r.status);
      expect(codes.filter((c) => c === 201)).toHaveLength(2); // alice had 3 active
      expect(codes.filter((c) => c === 409)).toHaveLength(10);
      const list = await api.http().get('/api/requests?status=OPEN&limit=50').set(auth(alice)).expect(200);
      expect(list.body.data.pagination.totalItems).toBe(3);
      const history = results.filter((r) => r.status === 201).map((r) => r.body.data.id);
      for (const id of history) expect((await api.details(alice, id)).history).toHaveLength(1);
    });
    it('competing assignments never exceed technician capacity or double-assign a request', async () => {
      const owner = (await api.register('conc@example.com')).token;
      const ids: number[] = [];
      for (let i = 0; i < 5; i++) ids.push((await api.newRequest(owner, { title: `Concurrent job ${i}` }).expect(201)).body.data.id);
      const res = await Promise.all(ids.map((id) => api.act(disp, id, 'assign', { technicianId: 5 })));
      expect(res.filter((r) => r.status === 200)).toHaveLength(3);
      expect(res.filter((r) => r.status === 409)).toHaveLength(2);
      const failed = ids.filter((_, i) => res[i].status === 409);
      for (const id of failed) {
        const d = await api.details(disp, id);
        expect(d.history).toHaveLength(1); expect(d.assignments).toHaveLength(0); expect(d.request.status).toBe('OPEN');
      }
      // same request assigned to two technicians at once: exactly one wins
      const target = ids.find((id) => failed.includes(id))!;
      const dup = await Promise.all([api.act(disp, target, 'assign', { technicianId: 3 }), api.act(disp, target, 'assign', { technicianId: 5 })]);
      expect(dup.map((r) => r.status).sort()).toEqual([200, 409]);
      expect((await api.details(disp, target)).assignments).toHaveLength(1);
    });
  });

  describe('6. Cross-cutting behaviour', () => {
    it('adds X-Request-Id and wraps success responses once, keeping status codes', async () => {
      const r = await api.http().get('/api/categories').set(auth(alice)).expect(200);
      expect(r.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
      expect(r.body).toEqual({ success: true, data: expect.any(Array), requestId: r.headers['x-request-id'] });
      const c = await api.newRequest(alice).expect(201);
      expect(c.body).toMatchObject({ success: true, requestId: c.headers['x-request-id'] });
      expect(c.body.data.success).toBeUndefined();
      const e = await api.http().get('/api/requests/abc').set(auth(alice)).expect(400);
      expect(e.body.success).toBeUndefined(); // errors are standard Nest exception bodies
      expect(e.headers['x-request-id']).toBeDefined();
      expect(JSON.stringify(e.body)).not.toMatch(/stack|at .*\.ts/);
    });
  });
});
