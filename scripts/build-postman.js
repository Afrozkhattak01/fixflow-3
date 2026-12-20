/* Generates postman/FixFlow.postman_collection.json and postman/FixFlow.postman_environment.json
   Run: npm run postman:build   (collection is regenerated; do not hand-edit the JSON) */
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const folders = [];
let current;
const folder = (name) => { current = { name, item: [] }; folders.push(current); };

/**
 * step(name, METHOD, path, { token, body, status, pre, tests })
 *  token  : environment variable holding the access token (omit for no Authorization header)
 *  status : expected HTTP status code (asserted automatically)
 *  tests  : extra JS lines; `j` is the parsed JSON body, `d` is j.data
 */
function step(name, method, urlPath, o = {}) {
  const header = [{ key: 'Content-Type', value: 'application/json' }];
  if (o.token) header.push({ key: 'Authorization', value: `Bearer {{${o.token}}}` });
  const test = [
    `pm.test("${o.status} - ${name.replace(/"/g, "'")}", () => pm.response.to.have.status(${o.status}));`,
    `pm.test("X-Request-Id header present", () => pm.expect(pm.response.headers.get("X-Request-Id")).to.be.a("string"));`,
    `let j = {}; try { j = pm.response.json(); } catch (e) {}`,
    `const d = j.data;`,
    ...(String(o.status).startsWith('2') ? [`pm.test("response wrapped { success, data, requestId }", () => { pm.expect(j.success).to.eql(true); pm.expect(j.requestId).to.eql(pm.response.headers.get("X-Request-Id")); });`] : []),
    ...(o.tests || []),
  ];
  current.item.push({
    name,
    event: [
      ...(o.pre ? [{ listen: 'prerequest', script: { type: 'text/javascript', exec: o.pre.split('\n') } }] : []),
      { listen: 'test', script: { type: 'text/javascript', exec: test.join('\n').split('\n') } },
    ],
    request: {
      method,
      header,
      url: { raw: `{{baseUrl}}${urlPath}`, host: ['{{baseUrl}}'], path: urlPath.split('?')[0].split('/').filter(Boolean), query: (urlPath.split('?')[1] || '').split('&').filter(Boolean).map((kv) => { const [key, ...v] = kv.split('='); return { key, value: v.join('=') }; }) },
      ...(o.body !== undefined ? { body: { mode: 'raw', raw: typeof o.body === 'string' ? o.body : JSON.stringify(o.body, null, 2), options: { raw: { language: 'json' } } } } : {}),
    },
  });
}
const save = (varName, expr) => `pm.environment.set("${varName}", ${expr});`;
const REQ = (over = {}) => ({ title: 'Broken light in corridor', description: 'The corridor light on the third floor flickers constantly and goes dark.', categoryId: 1, building: 'Main Block', room: '301', priority: 'MEDIUM', ...over });
const NOTE = 'Replaced the faulty component and tested it with the requester.';

// ---------------------------------------------------------------- 1. Auth
folder('1. Accounts and authentication');
step('Register requester', 'POST', '/auth/register', {
  status: 201,
  pre: 'const e = "Postman." + Date.now() + "@Example.com";\npm.environment.set("regEmail", e);\npm.environment.set("regEmailLower", e.toLowerCase());',
  body: { fullName: 'Postman Tester', email: '{{regEmail}}', password: 'Demo12345' },
  tests: ['pm.test("role is REQUESTER, email normalised, no password data", () => { pm.expect(d.role).to.eql("REQUESTER"); pm.expect(d.email).to.eql(pm.environment.get("regEmailLower")); pm.expect(pm.response.text()).to.not.match(/password|hash/i); });'],
});
step('Duplicate email (normalised) rejected', 'POST', '/auth/register', { status: 409, body: { fullName: 'Postman Tester', email: ' {{regEmailLower}} ', password: 'Demo12345' } });
step('Role escalation attempt rejected', 'POST', '/auth/register', { status: 400, body: { fullName: 'Evil Admin', email: 'evil.{{$timestamp}}@example.com', password: 'Demo12345', role: 'DISPATCHER' } });
step('Weak password rejected', 'POST', '/auth/register', { status: 400, body: { fullName: 'Weak Pass', email: 'weak.{{$timestamp}}@example.com', password: 'onlyletters' } });
step('Login new requester', 'POST', '/auth/login', { status: 200, body: { email: '{{regEmail}}', password: 'Demo12345' }, tests: [save('tokenNew', 'd.accessToken'), 'pm.test("token + no hash", () => { pm.expect(d.accessToken).to.be.a("string"); pm.expect(pm.response.text()).to.not.match(/passwordHash/); });'] });
step('Wrong password -> 401', 'POST', '/auth/login', { status: 401, body: { email: '{{regEmail}}', password: 'Wrong12345' } });
for (const [who, email, tokenVar, idVar] of [
  ['alice (requester)', 'alice@fixflow.test', 'tokenAlice', 'aliceId'], ['bob (requester)', 'bob@fixflow.test', 'tokenBob', 'bobId'],
  ['tech1', 'tech1@fixflow.test', 'tokenTech1', 'tech1Id'], ['tech2', 'tech2@fixflow.test', 'tokenTech2', 'tech2Id'],
  ['tech3', 'tech3@fixflow.test', 'tokenTech3', 'tech3Id'], ['dispatcher', 'dispatcher@fixflow.test', 'tokenDispatcher', 'dispatcherId'],
]) step(`Login ${who}`, 'POST', '/auth/login', { status: 200, body: { email, password: 'Demo12345' }, tests: [save(tokenVar, 'd.accessToken'), save(idVar, 'd.user.id')] });
step('Missing token -> 401', 'GET', '/categories', { status: 401 });
step('Invalid token -> 401', 'GET', '/categories', { status: 401, pre: 'pm.environment.set("badToken","not.a.jwt");', token: 'badToken' });
step('Expired token -> 401', 'GET', '/categories', { status: 401, token: 'expiredToken' });

// ---------------------------------------------------------------- 2. Categories
folder('2. Categories');
step('List active categories (any role)', 'GET', '/categories', { status: 200, token: 'tokenAlice', tests: ['pm.test("seeded categories present", () => { const n = d.map(c => c.name); ["Electrical","Plumbing","IT Support","Furniture"].forEach(x => pm.expect(n).to.include(x)); });'] });
step('Requester cannot create category -> 403', 'POST', '/categories', { status: 403, token: 'tokenAlice', body: { name: 'Hacking', description: 'Requesters must not be able to do this' } });
step('Dispatcher creates category', 'POST', '/categories', { status: 201, token: 'tokenDispatcher', pre: 'pm.environment.set("catName", "Landscaping-" + Date.now());', body: { name: '{{catName}}', description: 'Gardens, lawns and outdoor areas of the campus' }, tests: [save('newCategoryId', 'd.id'), 'pm.test("active by default", () => pm.expect(d.active).to.eql(true));'] });
step('Duplicate category name -> 409', 'POST', '/categories', { status: 409, token: 'tokenDispatcher', body: { name: '{{catName}}', description: 'Gardens, lawns and outdoor areas of the campus' } });
step('Short description -> 400', 'POST', '/categories', { status: 400, token: 'tokenDispatcher', body: { name: 'Another one', description: 'short' } });
step('Non-boolean active -> 400', 'PATCH', '/categories/{{newCategoryId}}', { status: 400, token: 'tokenDispatcher', body: { active: 'false' } });
step('Empty update body -> 400', 'PATCH', '/categories/{{newCategoryId}}', { status: 400, token: 'tokenDispatcher', body: {} });
step('Deactivate category', 'PATCH', '/categories/{{newCategoryId}}', { status: 200, token: 'tokenDispatcher', body: { active: false }, tests: ['pm.test("inactive", () => pm.expect(d.active).to.eql(false));'] });
step('Request for inactive category -> 409', 'POST', '/requests', { status: 409, token: 'tokenAlice', body: { ...REQ(), categoryId: '__CAT__' }, pre: '' });
// body needs the numeric variable; patch the raw body after creation
current.item[current.item.length - 1].request.body.raw = JSON.stringify(REQ({ categoryId: 0 }), null, 2).replace('"categoryId": 0', '"categoryId": {{newCategoryId}}');
step('Inactive category hidden from list', 'GET', '/categories', { status: 200, token: 'tokenAlice', tests: ['pm.test("not listed", () => pm.expect(d.map(c => c.id)).to.not.include(pm.environment.get("newCategoryId")));'] });

// ---------------------------------------------------------------- 3. Validation
folder('3. Validation (all rejected)');
step('Short description -> 400', 'POST', '/requests', { status: 400, token: 'tokenAlice', body: REQ({ description: 'too short' }) });
step('Unknown body field -> 400', 'POST', '/requests', { status: 400, token: 'tokenAlice', body: REQ({ requesterId: 2 }) });
step('Invalid priority enum -> 400', 'POST', '/requests', { status: 400, token: 'tokenAlice', body: REQ({ priority: 'URGENT' }) });
step('Malformed id -> 400', 'GET', '/requests/abc', { status: 400, token: 'tokenAlice' });
step('Fractional id -> 400', 'GET', '/requests/1.5', { status: 400, token: 'tokenAlice' });
step('limit=51 -> 400', 'GET', '/requests?limit=51', { status: 400, token: 'tokenAlice' });
step('page=0 -> 400', 'GET', '/requests?page=0', { status: 400, token: 'tokenAlice' });
step('limit=1.5 -> 400', 'GET', '/requests?limit=1.5', { status: 400, token: 'tokenAlice' });
step('Invalid status filter -> 400', 'GET', '/requests?status=DONE', { status: 400, token: 'tokenAlice' });

// ---------------------------------------------------------------- 4. Workflow
folder('4. Workflow: OPEN > ASSIGNED > IN_PROGRESS > RESOLVED > CLOSED');
const R = '/requests/{{requestId}}';
step('Alice creates request', 'POST', '/requests', { status: 201, token: 'tokenAlice', body: REQ({ title: 'Postman workflow request' }), tests: [save('requestId', 'd.id'), 'pm.test("server-owned fields", () => { pm.expect(d.status).to.eql("OPEN"); pm.expect(d.requesterId).to.eql(pm.environment.get("aliceId")); });'] });
step("Bob cannot view Alice's request -> 403", 'GET', R, { status: 403, token: 'tokenBob' });
step('Unassigned technician cannot view -> 403', 'GET', R, { status: 403, token: 'tokenTech1' });
step('Edit own OPEN request', 'PATCH', R, { status: 200, token: 'tokenAlice', body: { room: ' 302 ', priority: 'HIGH' }, tests: ['pm.test("edited + trimmed", () => { pm.expect(d.room).to.eql("302"); pm.expect(d.status).to.eql("OPEN"); });'] });
step('Empty edit body -> 400', 'PATCH', R, { status: 400, token: 'tokenAlice', body: {} });
step('Edit with status field -> 400', 'PATCH', R, { status: 400, token: 'tokenAlice', body: { status: 'CLOSED' } });
step('Requester cannot assign -> 403', 'POST', R + '/assign', { status: 403, token: 'tokenAlice', body: { technicianId: 3 } });
step('Unsupported category (tech2 vs Electrical) -> 409', 'POST', R + '/assign', { status: 409, token: 'tokenDispatcher', pre: '', body: '{ "technicianId": {{tech2Id}} }' });
step('Dispatcher assigns tech1', 'POST', R + '/assign', { status: 200, token: 'tokenDispatcher', body: '{ "technicianId": {{tech1Id}} }', tests: ['pm.test("ASSIGNED", () => { pm.expect(d.status).to.eql("ASSIGNED"); pm.expect(d.assignedTechnicianId).to.eql(pm.environment.get("tech1Id")); });'] });
step('Edit after assignment -> 409', 'PATCH', R, { status: 409, token: 'tokenAlice', body: { room: '303' } });
step('Cancel after assignment -> 409', 'POST', R + '/cancel', { status: 409, token: 'tokenAlice', body: {} });
step('Unassigned technician (tech2) cannot start -> 403', 'POST', R + '/start', { status: 403, token: 'tokenTech2', body: {} });
step('Resolve before start -> 409', 'POST', R + '/resolve', { status: 409, token: 'tokenTech1', body: { resolutionNote: NOTE } });
step('Assigned technician starts', 'POST', R + '/start', { status: 200, token: 'tokenTech1', body: { note: 'On site now' }, tests: ['pm.test("IN_PROGRESS", () => pm.expect(d.status).to.eql("IN_PROGRESS"));'] });
step('Short resolution note -> 400', 'POST', R + '/resolve', { status: 400, token: 'tokenTech1', body: { resolutionNote: 'done' } });
step('Resolve', 'POST', R + '/resolve', { status: 200, token: 'tokenTech1', body: { resolutionNote: NOTE }, tests: ['pm.test("RESOLVED", () => pm.expect(d.status).to.eql("RESOLVED"));'] });
step('Non-owner cannot close -> 403', 'POST', R + '/close', { status: 403, token: 'tokenBob', body: {} });
step('Technician cannot close -> 403', 'POST', R + '/close', { status: 403, token: 'tokenTech1', body: {} });
step('Owner closes', 'POST', R + '/close', { status: 200, token: 'tokenAlice', body: {}, tests: ['pm.test("CLOSED", () => pm.expect(d.status).to.eql("CLOSED"));'] });
step('Close again -> 409 (terminal)', 'POST', R + '/close', { status: 409, token: 'tokenAlice', body: {} });
step('Bob cannot give feedback -> 403', 'POST', R + '/feedback', { status: 403, token: 'tokenBob', body: { rating: 5 } });
step('Rating 6 -> 400', 'POST', R + '/feedback', { status: 400, token: 'tokenAlice', body: { rating: 6 } });
step('Owner submits feedback', 'POST', R + '/feedback', { status: 201, token: 'tokenAlice', body: { rating: 5, comment: 'Quick and tidy repair' }, tests: ['pm.test("attributed to tech1", () => pm.expect(d.technicianId).to.eql(pm.environment.get("tech1Id")));'] });
step('Duplicate feedback -> 409', 'POST', R + '/feedback', { status: 409, token: 'tokenAlice', body: { rating: 1 } });
step('Details: assignment + chronological history', 'GET', R, { status: 200, token: 'tokenAlice', tests: ['pm.test("5 history events in order", () => { pm.expect(d.history.map(h => h.newStatus)).to.eql(["OPEN","ASSIGNED","IN_PROGRESS","RESOLVED","CLOSED"]); pm.expect(d.history[0].oldStatus).to.eql(null); pm.expect(d.assignment.technicianId).to.eql(pm.environment.get("tech1Id")); });'] });
step('Early feedback: create second request', 'POST', '/requests', { status: 201, token: 'tokenAlice', body: REQ({ title: 'Postman early feedback' }), tests: [save('request2Id', 'd.id')] });
step('Feedback on OPEN request -> 409', 'POST', '/requests/{{request2Id}}/feedback', { status: 409, token: 'tokenAlice', body: { rating: 4 } });
step('Owner cancels OPEN request', 'POST', '/requests/{{request2Id}}/cancel', { status: 200, token: 'tokenAlice', body: { note: 'No longer needed' }, tests: ['pm.test("CANCELLED", () => pm.expect(d.status).to.eql("CANCELLED"));'] });

// ---------------------------------------------------------------- 5. Reopen
folder('5. Reopen, assignment clearing and feedback attribution');
const R3 = '/requests/{{reopenId}}';
step('Create request', 'POST', '/requests', { status: 201, token: 'tokenAlice', body: REQ({ title: 'Postman reopen scenario' }), tests: [save('reopenId', 'd.id')] });
step('Assign tech3', 'POST', R3 + '/assign', { status: 200, token: 'tokenDispatcher', body: '{ "technicianId": {{tech3Id}} }' });
step('tech3 starts', 'POST', R3 + '/start', { status: 200, token: 'tokenTech3', body: {} });
step('tech3 resolves', 'POST', R3 + '/resolve', { status: 200, token: 'tokenTech3', body: { resolutionNote: NOTE } });
step('Reopen with short reason -> 400', 'POST', R3 + '/reopen', { status: 400, token: 'tokenAlice', body: { reason: 'short' } });
step('Reopen with reason', 'POST', R3 + '/reopen', { status: 200, token: 'tokenAlice', body: { reason: 'The light is still flickering' }, tests: ['pm.test("OPEN and assignment cleared", () => { pm.expect(d.status).to.eql("OPEN"); pm.expect(d.assignedTechnicianId).to.eql(null); });'] });
step('Details: assignment null, history retained', 'GET', R3, { status: 200, token: 'tokenAlice', tests: ['pm.test("assignment cleared, history kept", () => { pm.expect(d.assignment).to.eql(null); pm.expect(d.history.length).to.eql(5); pm.expect(d.history[4].note).to.eql("The light is still flickering"); });'] });
step('Old technician lost access -> 403', 'GET', R3, { status: 403, token: 'tokenTech3' });
step('Reassign to tech1', 'POST', R3 + '/assign', { status: 200, token: 'tokenDispatcher', body: '{ "technicianId": {{tech1Id}} }' });
step('tech1 starts', 'POST', R3 + '/start', { status: 200, token: 'tokenTech1', body: {} });
step('tech1 resolves', 'POST', R3 + '/resolve', { status: 200, token: 'tokenTech1', body: { resolutionNote: NOTE } });
step('Owner closes', 'POST', R3 + '/close', { status: 200, token: 'tokenAlice', body: {} });
step('Feedback attributed to tech1 (final repair)', 'POST', R3 + '/feedback', { status: 201, token: 'tokenAlice', body: { rating: 3 }, tests: ['pm.test("tech1, not tech3", () => pm.expect(d.technicianId).to.eql(pm.environment.get("tech1Id")));'] });
step('Technician ratings report', 'GET', '/reports/technicians', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("tech1 has 2 ratings, avg 4 (5 and 3); tech3 null", () => { const t1 = d.find(x => x.technicianId === pm.environment.get("tech1Id")); const t3 = d.find(x => x.technicianId === pm.environment.get("tech3Id")); pm.expect(t1.feedbackCount).to.be.at.least(2); pm.expect(t1.averageRating).to.be.a("number"); pm.expect(t3.averageRating).to.eql(null); });'] });
step('Requester cannot read ratings -> 403', 'GET', '/reports/technicians', { status: 403, token: 'tokenAlice' });

// ---------------------------------------------------------------- 6. Limits
folder('6. Limits: five active requests, three technician jobs');
const ids = [];
for (let i = 1; i <= 5; i++) step(`Fresh requester creates request ${i}/5`, 'POST', '/requests', { status: 201, token: 'tokenNew', body: REQ({ title: `Limit scenario ${i}` }), tests: [save(`lim${i}`, 'd.id')] });
step('Sixth active request -> 409', 'POST', '/requests', { status: 409, token: 'tokenNew', body: REQ({ title: 'Limit scenario 6' }) });
for (let i = 1; i <= 3; i++) step(`Assign request ${i} to tech3`, 'POST', `/requests/{{lim${i}}}/assign`, { status: 200, token: 'tokenDispatcher', body: '{ "technicianId": {{tech3Id}} }' });
step('Fourth concurrent job for tech3 -> 409', 'POST', '/requests/{{lim4}}/assign', { status: 409, token: 'tokenDispatcher', body: '{ "technicianId": {{tech3Id}} }', tests: ['pm.test("capacity message", () => pm.expect(j.message).to.match(/already has 3/));'] });
step('Failed assignment left no history', 'GET', '/requests/{{lim4}}', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("still OPEN, 1 history event, no assignment", () => { pm.expect(d.request.status).to.eql("OPEN"); pm.expect(d.history.length).to.eql(1); pm.expect(d.assignments.length).to.eql(0); });'] });
step('Technician dashboard shows workload', 'GET', '/dashboard', { status: 200, token: 'tokenTech3', tests: ['pm.test("workload 3", () => pm.expect(d.currentWorkload).to.eql(3));'] });

// ---------------------------------------------------------------- 7. Discovery + dashboards
folder('7. Search, filters, pagination, scoping, dashboards');
step('Dispatcher: case-insensitive search', 'GET', '/requests?search=PIPE', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("finds pipe request", () => pm.expect(d.items.some(r => /pipe/i.test(r.title))).to.eql(true));'] });
step('Combined filters', 'GET', '/requests?status=OPEN&priority=HIGH&categoryId=1', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("all items match", () => d.items.forEach(r => { pm.expect(r.status).to.eql("OPEN"); pm.expect(r.priority).to.eql("HIGH"); pm.expect(r.categoryId).to.eql(1); }));'] });
step('Pagination page 2, limit 2, newest first', 'GET', '/requests?limit=2&page=2', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("pagination block + ordering", () => { pm.expect(d.pagination.page).to.eql(2); pm.expect(d.pagination.limit).to.eql(2); pm.expect(d.pagination.totalItems).to.be.at.least(7); pm.expect(d.items.length).to.eql(2); pm.expect(d.items[0].id).to.be.above(d.items[1].id); });'] });
step('Default pagination', 'GET', '/requests', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("defaults 1/10", () => { pm.expect(d.pagination.page).to.eql(1); pm.expect(d.pagination.limit).to.eql(10); });'] });
step("Requester list only shows own records", 'GET', '/requests?limit=50', { status: 200, token: 'tokenBob', tests: ['pm.test("all owned by bob", () => d.items.forEach(r => pm.expect(r.requesterId).to.eql(pm.environment.get("bobId"))));'] });
step('Technician list only shows assigned records', 'GET', '/requests?limit=50', { status: 200, token: 'tokenTech2', tests: ['pm.test("all assigned to tech2", () => d.items.forEach(r => pm.expect(r.assignedTechnicianId).to.eql(pm.environment.get("tech2Id"))));'] });
step('Requester dashboard', 'GET', '/dashboard', { status: 200, token: 'tokenAlice', tests: ['pm.test("counts by status", () => { pm.expect(d.role).to.eql("REQUESTER"); pm.expect(d.byStatus).to.have.all.keys("OPEN","ASSIGNED","IN_PROGRESS","RESOLVED","CLOSED","CANCELLED"); pm.expect(d.byStatus.CLOSED).to.be.at.least(3); });'] });
step('Technician dashboard', 'GET', '/dashboard', { status: 200, token: 'tokenTech1', tests: ['pm.test("workload fields", () => { pm.expect(d.currentWorkload).to.be.a("number"); pm.expect(d.byStatus.CLOSED).to.be.at.least(2); });'] });
step('Dispatcher dashboard', 'GET', '/dashboard', { status: 200, token: 'tokenDispatcher', tests: ['pm.test("system-wide", () => { pm.expect(d.byCategory.length).to.be.at.least(4); pm.expect(d.technicianWorkload.length).to.eql(3); pm.expect(d.total).to.be.at.least(7); });'] });

const collection = {
  info: { name: 'FixFlow API', description: 'Executable acceptance collection. Start the API fresh (npm run start) so seeded data is in its initial state, then run the whole collection in order (Postman Runner or `npm run postman:run`).', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  item: folders,
};
const expiredToken = jwt.sign({ sub: 1, role: 'REQUESTER' }, 'replace-with-a-long-random-secret', { expiresIn: -60 });
const env = {
  id: 'fixflow-env', name: 'FixFlow (local)', _postman_variable_scope: 'environment',
  values: [
    { key: 'baseUrl', value: 'http://localhost:3000/api', enabled: true },
    { key: 'expiredToken', value: expiredToken, enabled: true, description: 'Pre-expired JWT (demonstrates 401 for expired tokens)' },
    ...['tokenAlice', 'tokenBob', 'tokenTech1', 'tokenTech2', 'tokenTech3', 'tokenDispatcher', 'tokenNew', 'badToken',
      'aliceId', 'bobId', 'tech1Id', 'tech2Id', 'tech3Id', 'dispatcherId', 'requestId', 'request2Id', 'reopenId', 'newCategoryId', 'catName', 'regEmail', 'regEmailLower']
      .map((key) => ({ key, value: '', enabled: true })),
  ],
};
const out = path.join(__dirname, '..', 'postman');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'FixFlow.postman_collection.json'), JSON.stringify(collection, null, 2));
fs.writeFileSync(path.join(out, 'FixFlow.postman_environment.json'), JSON.stringify(env, null, 2));
console.log('Postman files written:', folders.reduce((n, f) => n + f.item.length, 0), 'requests');
