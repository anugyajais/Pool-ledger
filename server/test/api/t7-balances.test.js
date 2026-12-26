import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { importCsv, importSms, inbox, makeGroup, sample, signUp } from '../helpers/people.js';
import { useTestDatabase } from '../helpers/testDatabase.js';

// Remove `.skip` when you start T7.
describe.skip('T7: balances and payments', () => {
  useTestDatabase();
  const app = createApp();

  /** Follows the whole example in docs/PLAN.md, from import to shared bills. */
  async function sharedFlat() {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    const meera = await signUp(app, 'Meera');
    const group = await makeGroup(asha, rohan, meera);
    const everyone = [asha.id, rohan.id, meera.id];

    await importCsv(asha, sample('asha-bank.csv'));
    await importSms(asha, sample('asha-sms.txt'));
    await importSms(rohan, sample('rohan-sms.txt'));
    const [unsure] = await inbox(asha, 'needs_review');
    await asha.agent.post(`/api/transactions/${unsure.id}/review`).send({ decision: 'duplicate' });

    for (const [person, words] of [[asha, ['SPICE', 'ELECTRICITY', 'BASKET']], [rohan, ['homefibre']]]) {
      const payments = await inbox(person, 'new');
      for (const word of words) {
        const { id } = payments.find((t) => t.description.includes(word));
        const res = await person.agent
          .post(`/api/groups/${group.id}/expenses`)
          .send({ transactionId: id, memberIds: everyone });
        expect(res.status).toBe(201);
      }
    }
    return { asha, rohan, meera, group };
  }

  const balances = (person, group) => person.agent.get(`/api/groups/${group.id}/balances`);
  const pay = (person, group, body) => person.agent.post(`/api/groups/${group.id}/settlements`).send(body);

  it('matches the example in docs/PLAN.md', async () => {
    const { asha, rohan, meera, group } = await sharedFlat();
    const res = await balances(meera, group);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      balances: [
        { userId: asha.id, name: 'Asha', balancePaise: 268366 },
        { userId: rohan.id, name: 'Rohan', balancePaise: -74183 },
        { userId: meera.id, name: 'Meera', balancePaise: -194183 },
      ],
      suggestedPayments: [
        { from: meera.id, to: asha.id, amountPaise: 194183 },
        { from: rohan.id, to: asha.id, amountPaise: 74183 },
      ],
    });
  });

  it('updates after a payment is recorded', async () => {
    const { asha, rohan, meera, group } = await sharedFlat();
    const res = await pay(meera, group, { from: meera.id, to: asha.id, amountPaise: 194183 });
    expect(res.status).toBe(201);
    expect((await balances(asha, group)).body.suggestedPayments).toEqual([
      { from: rohan.id, to: asha.id, amountPaise: 74183 },
    ]);
  });

  it('lets only the payer or the receiver record a payment', async () => {
    const { asha, rohan, meera, group } = await sharedFlat();
    const payment = { from: meera.id, to: asha.id, amountPaise: 100 };
    expect((await pay(rohan, group, payment)).status).toBe(403);
    expect((await pay(asha, group, payment)).status).toBe(201);
  });

  it('refuses impossible payments', async () => {
    const { asha, meera, group } = await sharedFlat();
    const stranger = await signUp(app, 'Stranger');
    const good = { from: asha.id, to: meera.id, amountPaise: 100 };
    for (const change of [{ amountPaise: 0 }, { amountPaise: -5 }, { amountPaise: 1.5 }, { to: asha.id }, { to: stranger.id }]) {
      expect((await pay(asha, group, { ...good, ...change })).status).toBe(400);
    }
  });

  it('hides balances from strangers', async () => {
    const { group } = await sharedFlat();
    const stranger = await signUp(app, 'Stranger');
    expect((await balances(stranger, group)).status).toBe(404);
    expect((await pay(stranger, group, { from: stranger.id, to: stranger.id, amountPaise: 1 })).status).toBe(404);
  });
});
