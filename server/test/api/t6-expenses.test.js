import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { importCsv, inbox, makeGroup, sample, signUp } from '../helpers/people.js';
import { useTestDatabase } from '../helpers/testDatabase.js';

// Remove `.skip` when you start T6.
describe('T6: shared expenses', () => {
  useTestDatabase();
  const app = createApp();

  const share = (person, groupId, transactionId, memberIds) =>
    person.agent.post(`/api/groups/${groupId}/expenses`).send({ transactionId, memberIds });

  async function setUp() {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    const meera = await signUp(app, 'Meera');
    const group = await makeGroup(asha, rohan, meera);
    await importCsv(asha, sample('asha-bank.csv'));
    const payments = await inbox(asha, 'new');
    const find = (text) => payments.find((t) => t.description.includes(text));
    return { asha, rohan, meera, group, find, everyone: [asha.id, rohan.id, meera.id] };
  }

  it('splits a payment, giving leftover paise by joining order', async () => {
    const { asha, rohan, meera, group, find } = await setUp();
    // The ids are sent in another order on purpose. The result must not depend on it.
    const res = await share(asha, group.id, find('BASKET').id, [meera.id, rohan.id, asha.id]);
    expect(res.status).toBe(201);
    expect(res.body.expense).toEqual({
      id: expect.any(String),
      description: 'CARD-DAILY BASKET GROCERIES',
      occurredOn: '2026-12-20',
      amountPaise: 87550,
      paidBy: asha.id,
      shares: [
        { userId: asha.id, sharePaise: 29184 },
        { userId: rohan.id, sharePaise: 29183 },
        { userId: meera.id, sharePaise: 29183 },
      ],
    });
  });

  it('shows the expense to the group and moves the payment out of the inbox', async () => {
    const { asha, rohan, group, find, everyone } = await setUp();
    const { id } = find('SPICE');
    await share(asha, group.id, id, everyone);

    const res = await rohan.agent.get(`/api/groups/${group.id}/expenses`);
    expect(res.body.expenses).toHaveLength(1);
    // Bank details stay with the owner.
    expect(JSON.stringify(res.body)).not.toContain('635210000101');
    expect((await inbox(asha, 'shared')).map((t) => t.id)).toEqual([id]);
  });

  it('can split between only some members', async () => {
    const { asha, rohan, group, find } = await setUp();
    const res = await share(asha, group.id, find('SPICE').id, [rohan.id]);
    expect(res.body.expense.shares).toEqual([{ userId: rohan.id, sharePaise: 135000 }]);
  });

  it('shares a payment only once, even with a double click', async () => {
    const { asha, group, find, everyone } = await setUp();
    const { id } = find('SPICE');
    const results = await Promise.all([share(asha, group.id, id, everyone), share(asha, group.id, id, everyone)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await asha.agent.get(`/api/groups/${group.id}/expenses`)).body.expenses).toHaveLength(1);
  });

  it('refuses money received and personal payments', async () => {
    const { asha, group, find, everyone } = await setUp();
    expect((await share(asha, group.id, find('UPI-ROHAN').id, everyone)).status).toBe(409);
    await asha.agent.patch(`/api/transactions/${find('SPICE').id}`).send({ status: 'personal' });
    expect((await share(asha, group.id, find('SPICE').id, everyone)).status).toBe(409);
  });

  it('refuses nobody, repeated people and people outside the group', async () => {
    const { asha, group, find } = await setUp();
    const stranger = await signUp(app, 'Stranger');
    const { id } = find('SPICE');
    for (const ids of [[], [asha.id, asha.id], [asha.id, stranger.id], ['not-an-id']]) {
      expect((await share(asha, group.id, id, ids)).status).toBe(400);
    }
    expect((await inbox(asha, 'shared'))).toEqual([]);
  });

  it("blocks strangers and other people's payments with 404", async () => {
    const { rohan, group, find, everyone } = await setUp();
    const stranger = await signUp(app, 'Stranger');
    expect((await share(rohan, group.id, find('SPICE').id, everyone)).status).toBe(404);
    expect((await share(stranger, group.id, find('SPICE').id, everyone)).status).toBe(404);
    expect((await stranger.agent.get(`/api/groups/${group.id}/expenses`)).status).toBe(404);
  });
});

// Added after the security review at the end of T5–T7.
describe('T6: security review fixes', () => {
  useTestDatabase();
  const app = createApp();

  it('hides long numbers in a shared bank narration from the group', async () => {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    const group = await makeGroup(asha, rohan);
    // Real bank narrations often repeat the reference and a phone-number UPI id. These are made up.
    const csv = [
      'Date,Narration,Ref No,Debit,Credit',
      '18/12/2026,UPI-SPICE HUB-635210000101-9876543210@ybl,635210000101,1350.00,',
    ].join('\n');
    await importCsv(asha, csv);
    const [payment] = await inbox(asha, 'new');

    const res = await asha.agent
      .post(`/api/groups/${group.id}/expenses`)
      .send({ transactionId: payment.id, memberIds: [asha.id, rohan.id] });
    expect(res.status).toBe(201);
    expect(res.body.expense.description).toBe('UPI-SPICE HUB-XXXX-XXXX@ybl');

    const seen = JSON.stringify((await rohan.agent.get(`/api/groups/${group.id}/expenses`)).body);
    expect(seen).not.toContain('635210000101');
    expect(seen).not.toContain('9876543210');
    // The owner still sees their own payment as it was imported.
    expect((await inbox(asha, 'shared'))[0].description).toBe('UPI-SPICE HUB-635210000101-9876543210@ybl');
  });
});
