import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { makeGroup, signUp } from '../helpers/people.js';
import { useTestDatabase } from '../helpers/testDatabase.js';

// Remove `.skip` when you start T4.
describe.skip('T4: accounts', () => {
  useTestDatabase();
  const app = createApp();
  const asha = { name: 'Asha', email: 'Asha@Example.com', password: 'correct-horse' };

  it('registers, stays logged in, and never returns the password hash', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send(asha);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ user: { id: expect.any(String), name: 'Asha', email: 'asha@example.com' } });

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body).toEqual(res.body);
  });

  it('keeps the login in a cookie that page scripts cannot read', async () => {
    const res = await request(app).post('/api/auth/register').send(asha);
    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('refuses a second account with the same email in different case', async () => {
    await request(app).post('/api/auth/register').send(asha);
    const res = await request(app).post('/api/auth/register').send({ ...asha, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    ['a short password', { password: 'short' }],
    ['a bad email', { email: 'not-an-email' }],
    ['an empty name', { name: '   ' }],
    ['an object instead of text', { email: { $gt: '' } }],
  ])('rejects %s', async (_name, change) => {
    const res = await request(app).post('/api/auth/register').send({ ...asha, ...change });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in, and gives the same answer for a wrong password and an unknown email', async () => {
    await request(app).post('/api/auth/register').send(asha);

    const ok = await request(app).post('/api/auth/login').send({ email: asha.email, password: asha.password });
    expect(ok.status).toBe(200);
    expect(ok.body.user.name).toBe('Asha');

    const wrong = await request(app).post('/api/auth/login').send({ email: asha.email, password: 'wrong-password' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'no@example.com', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('logs out', async () => {
    const { agent } = await signUp(app, 'Asha');
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('refuses a missing or fake login cookie', async () => {
    const missing = await request(app).get('/api/groups');
    const fake = await request(app).get('/api/groups').set('Cookie', 'token=fake; session=fake');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('NOT_LOGGED_IN');
    expect(fake.status).toBe(401);
  });
});

describe.skip('T4: groups', () => {
  useTestDatabase();
  const app = createApp();

  it('lets people join with the invite code and lists members in joining order', async () => {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    const group = await makeGroup(asha, rohan);

    const res = await rohan.agent.get(`/api/groups/${group.id}`);
    expect(res.status).toBe(200);
    expect(res.body.group).toEqual({
      id: group.id,
      name: 'Flat 12',
      inviteCode: group.inviteCode,
      // Names only: emails stay private.
      members: [
        { id: asha.id, name: 'Asha' },
        { id: rohan.id, name: 'Rohan' },
      ],
    });
  });

  it('does not add the same person twice', async () => {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    const group = await makeGroup(asha, rohan, rohan);
    const res = await asha.agent.get(`/api/groups/${group.id}`);
    expect(res.body.group.members).toHaveLength(2);
  });

  it('keeps both people when they join at the same moment', async () => {
    const [asha, rohan, meera] = [await signUp(app, 'Asha'), await signUp(app, 'Rohan'), await signUp(app, 'Meera')];
    const group = await makeGroup(asha);
    const join = (person) => person.agent.post('/api/groups/join').send({ inviteCode: group.inviteCode });
    await Promise.all([join(rohan), join(meera)]);
    const res = await asha.agent.get(`/api/groups/${group.id}`);
    expect(res.body.group.members).toHaveLength(3);
  });

  it('shows people only their own groups', async () => {
    const asha = await signUp(app, 'Asha');
    const stranger = await signUp(app, 'Stranger');
    const group = await makeGroup(asha);

    expect((await asha.agent.get('/api/groups')).body.groups.map((g) => g.id)).toEqual([group.id]);
    expect((await stranger.agent.get('/api/groups')).body.groups).toEqual([]);
    expect((await stranger.agent.get(`/api/groups/${group.id}`)).status).toBe(404);
  });

  it('returns 404 for a wrong invite code and for an id that is not an id', async () => {
    const asha = await signUp(app, 'Asha');
    expect((await asha.agent.post('/api/groups/join').send({ inviteCode: 'WRONG' })).status).toBe(404);
    expect((await asha.agent.get('/api/groups/not-an-id')).status).toBe(404);
  });
});
