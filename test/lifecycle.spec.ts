import { INestApplication, Logger } from '@nestjs/common';
import { writeFileSync } from 'fs';
import { Api, PW, auth, makeApp, reseed } from './helpers';

/** Captures lifecycle + HTTP log lines for three scenarios on GET /api/requests and saves them as evidence. */
describe('Request lifecycle evidence (GET /api/requests)', () => {
  let app: INestApplication; let api: Api; let lines: string[] = [];
  beforeAll(async () => {
    app = await makeApp(); api = new Api(app); reseed(app);
    jest.spyOn(Logger.prototype, 'log').mockImplementation((m: any) => { lines.push(String(m)); });
  });
  afterAll(async () => { jest.restoreAllMocks(); await app.close(); });

  const stagesFor = (id: string) => lines.filter((l) => l.includes(id)).map((l) => l.replace(`[${id}] `, ''));
  const evidence: string[] = [];
  const record = (title: string, status: number, stages: string[]) => {
    evidence.push(`### ${title}  (HTTP ${status})`, ...stages.map((s, i) => `  ${i + 1}. ${s}`), '');
  };

  it('success path: every stage runs, interceptor wraps on return, final log line written', async () => {
    const token = await api.login('alice@fixflow.test');
    lines = [];
    const r = await api.http().get('/api/requests?limit=2').set(auth(token)).expect(200);
    const s = stagesFor(r.headers['x-request-id']);
    expect(s.map((x) => x.split(' - ')[0])).toEqual([
      '1 middleware', '2a guard', '2b guard', '3 interceptor (entry)', '4 pipe', '5 controller', '6 service',
      '7 interceptor (return)', expect.stringContaining('GET /api/requests 200'),
    ]);
    record('Success: valid token + valid query', 200, s);
  });

  it('401: guard rejects; pipes, interceptor, controller and service are skipped; middleware still logs', async () => {
    lines = [];
    const r = await api.http().get('/api/requests').expect(401);
    const s = stagesFor(r.headers['x-request-id']);
    expect(s).toHaveLength(3);
    expect(s[0]).toMatch(/^1 middleware/); expect(s[1]).toMatch(/^2a guard/); expect(s[2]).toMatch(/GET \/api\/requests 401/);
    record('Authentication failure: no Authorization header', 401, s);
  });

  it('400: pipe rejects after interceptor entry; interceptor sees the error; controller/service skipped', async () => {
    const token = await api.login('alice@fixflow.test');
    lines = [];
    const r = await api.http().get('/api/requests?limit=500').set(auth(token)).expect(400);
    const s = stagesFor(r.headers['x-request-id']);
    expect(s.map((x) => x.split(' - ')[0])).toEqual(['1 middleware', '2a guard', '2b guard', '3 interceptor (entry)', '4 pipe', '7 interceptor (error)', expect.stringContaining('GET /api/requests 400')]);
    record('Validation failure: limit=500', 400, s);
  });

  it('never logs passwords or tokens, even for login', async () => {
    lines = [];
    const res = await api.http().post('/api/auth/login').send({ email: 'alice@fixflow.test', password: PW }).expect(200);
    const all = lines.join('\n');
    expect(all).not.toContain(PW);
    expect(all).not.toContain(res.body.data.accessToken);
    expect(all).toMatch(/POST \/api\/auth\/login 200/);
    writeFileSync('evidence/lifecycle-evidence.txt', ['FixFlow lifecycle evidence - GET /api/requests (captured by test/lifecycle.spec.ts)', '', ...evidence].join('\n'));
  });
});
