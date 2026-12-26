import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { importCsv, importSms, inbox, makeGroup, sample, signUp } from '../helpers/people.js';
import { useTestDatabase } from '../helpers/testDatabase.js';

/**
 * Every route except health, register, login and logout. A new route is one new line.
 *
 * Paths use :group, :payment (a new payment of the owner's) and :unsure (one waiting for review).
 * The body is what a stranger sends: a request that WOULD change the owner's data if a check were missing.
 * 'csv' means a file upload.
 */
const ROUTES = [
  // method   path                                  body
  ['get', '/api/auth/me'],
  ['get', '/api/groups'],
  ['post', '/api/groups', { name: 'Flat 99' }],
  ['post', '/api/groups/join', { inviteCode: 'ABCDEFGH' }],
  ['get', '/api/groups/:group'],
  ['get', '/api/groups/:group/expenses'],
  ['post', '/api/groups/:group/expenses', (ids) => ({ transactionId: ids.payment, memberIds: [ids.stranger] })],
  ['get', '/api/groups/:group/balances'],
  ['post', '/api/groups/:group/settlements', (ids) => ({ from: ids.stranger, to: ids.owner, amountPaise: 100 })],
  ['post', '/api/imports/csv', 'csv'],
  ['post', '/api/imports/sms', { text: 'Rs.10.00 spent on Card XX4321 at TEA STALL on 20-12-26. -Demo Bank' }],
  ['get', '/api/transactions'],
  ['post', '/api/transactions/:unsure/review', { decision: 'keep' }],
  ['patch', '/api/transactions/:payment', { status: 'personal' }],
];

const ROUTES_WITH_AN_ID = ROUTES.filter(([, path]) => path.includes('/:'));

// A well-formed id that belongs to nothing, for requests that never get past the login check.
const NOBODY = '0123456789abcdef01234567';
const NO_IDS = { group: NOBODY, payment: NOBODY, unsure: NOBODY, owner: NOBODY, stranger: NOBODY };

function fill(path, ids) {
  return path.replace(':group', ids.group).replace(':payment', ids.payment).replace(':unsure', ids.unsure);
}

/** Sends one route from the table, as `client` (supertest without a login, or someone's agent). */
function send(client, [method, path, body], ids) {
  const req = client[method](fill(path, ids));
  if (body === 'csv') return req.attach('file', Buffer.from(sample('asha-bank.csv')), 'bank.csv');
  return req.send(typeof body === 'function' ? body(ids) : body);
}

/** Asha owns a group with Rohan, has imported payments and shared one. The stranger has an account and nothing else. */
async function setUp(app) {
  const asha = await signUp(app, 'Asha');
  const rohan = await signUp(app, 'Rohan');
  const stranger = await signUp(app, 'Stranger');
  const group = await makeGroup(asha, rohan);

  await importCsv(asha, sample('asha-bank.csv'));
  await importSms(asha, sample('asha-sms.txt'));
  const [unsure] = await inbox(asha, 'needs_review');
  const payments = await inbox(asha, 'new');
  const find = (text) => payments.find((t) => t.description.includes(text));

  // One shared expense, so the group's expenses and balances are not empty.
  const shared = await asha.agent
    .post(`/api/groups/${group.id}/expenses`)
    .send({ transactionId: find('ELECTRICITY').id, memberIds: [asha.id, rohan.id] });
  expect(shared.status).toBe(201);

  return {
    asha,
    stranger,
    ids: { group: group.id, payment: find('SPICE').id, unsure: unsure.id, owner: asha.id, stranger: stranger.id },
  };
}

/** Everything of Asha's that a stranger's request could change. */
async function ownerData(owner, groupId) {
  const read = async (path) => (await owner.agent.get(path)).body;
  return {
    inbox: await read('/api/transactions'),
    group: await read(`/api/groups/${groupId}`),
    expenses: await read(`/api/groups/${groupId}/expenses`),
    balances: await read(`/api/groups/${groupId}/balances`),
  };
}

describe('T11: every route needs a login', () => {
  useTestDatabase();
  const app = createApp();

  it.each(ROUTES)('%s %s returns 401 without a login', async (method, path, body) => {
    const res = await send(request(app), [method, path, body], NO_IDS);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('NOT_LOGGED_IN');
  });
});

describe("T11: a stranger cannot see or change someone else's data", () => {
  useTestDatabase();
  const app = createApp();

  it.each(ROUTES_WITH_AN_ID)('%s %s gives a stranger 404 and changes nothing', async (method, path, body) => {
    const { asha, stranger, ids } = await setUp(app);
    const before = await ownerData(asha, ids.group);

    const res = await send(stranger.agent, [method, path, body], ids);
    expect(res.status).toBe(404);

    expect(await ownerData(asha, ids.group)).toEqual(before);
  });
});
