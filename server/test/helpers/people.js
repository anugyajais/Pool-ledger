import { readFileSync } from 'node:fs';
import request from 'supertest';
import { expect } from 'vitest';

export const sample = (name) => readFileSync(new URL(`../../../sample-data/${name}`, import.meta.url), 'utf8');

/** Registers a person and returns an agent that stays logged in as them. */
export async function signUp(app, name) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name, email: `${name.toLowerCase()}@example.com`, password: 'correct-horse' });
  expect(res.status).toBe(201);
  return { agent, id: res.body.user.id, name };
}

/** Creates a group owned by the first person and has the others join in order. */
export async function makeGroup(first, ...others) {
  const created = await first.agent.post('/api/groups').send({ name: 'Flat 12' });
  expect(created.status).toBe(201);
  const { group } = created.body;
  for (const person of others) {
    const joined = await person.agent.post('/api/groups/join').send({ inviteCode: group.inviteCode });
    expect(joined.status).toBe(200);
  }
  return group;
}

export const importCsv = (person, text, filename = 'bank.csv') =>
  person.agent.post('/api/imports/csv').attach('file', Buffer.from(text), filename);

export const importSms = (person, text) => person.agent.post('/api/imports/sms').send({ text });

export async function inbox(person, status) {
  const res = await person.agent.get('/api/transactions').query(status ? { status } : {});
  expect(res.status).toBe(200);
  return res.body.transactions;
}
