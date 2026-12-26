import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { importCsv, importSms, inbox, makeGroup, sample, signUp } from '../helpers/people.js';
import { useTestDatabase } from '../helpers/testDatabase.js';

describe('T11: the full story from docs/PLAN.md', () => {
  useTestDatabase();
  const app = createApp();

  it('takes a flat from signing up to everyone settled, through the API only', async () => {
    // Asha, Rohan and Meera sign up and form a group.
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    const meera = await signUp(app, 'Meera');
    const group = await makeGroup(asha, rohan, meera);
    const everyone = [asha.id, rohan.id, meera.id];

    const review = (person, id, decision) => person.agent.post(`/api/transactions/${id}/review`).send({ decision });
    const balances = async () => (await asha.agent.get(`/api/groups/${group.id}/balances`)).body;

    // Asha imports her CSV and messages, and Rohan imports his messages ("Expected results").
    expect((await importCsv(asha, sample('asha-bank.csv'))).body).toMatchObject({
      added: 6,
      duplicates: 0,
      needsReview: 0,
      errors: [{ line: 8 }],
    });
    expect((await importSms(asha, sample('asha-sms.txt'))).body).toMatchObject({
      added: 1,
      duplicates: 1,
      needsReview: 1,
      errors: [{ line: 4 }],
    });
    expect((await importSms(rohan, sample('rohan-sms.txt'))).body).toEqual({
      added: 2,
      duplicates: 0,
      needsReview: 0,
      errors: [],
    });

    // Asha settles the unsure payment: the groceries message is the same payment as the bank row.
    const [unsure] = await inbox(asha, 'needs_review');
    expect(unsure.description).toBe('DAILY BASKET');
    expect((await review(asha, unsure.id, 'duplicate')).body.transaction.status).toBe('duplicate');
    expect(await inbox(asha, 'needs_review')).toEqual([]);

    // She marks the cab as personal.
    const cab = (await inbox(asha, 'new')).find((t) => t.description === 'citycabs@demobank');
    const personal = await asha.agent.patch(`/api/transactions/${cab.id}`).send({ status: 'personal' });
    expect(personal.body.transaction.status).toBe('personal');

    // She brings back the dinner message that was hidden automatically.
    // T11.md also asks to hide it again here. The API cannot do that yet (a kept payment is "new",
    // and a review only accepts unsure or hidden payments), so that step is left out of this commit.
    // See "Bug found" in docs/tasks/T11-report.md.
    const hidden = (await inbox(asha, 'duplicate')).find((t) => t.duplicateReason === 'same_reference');
    expect(hidden.description).toBe('spicehub@demobank');
    expect((await review(asha, hidden.id, 'keep')).body.transaction.status).toBe('new');

    // They share the four bills equally between Asha, Rohan and Meera.
    async function share(person, words) {
      const payment = (await inbox(person, 'new')).find((t) => t.description.includes(words));
      const res = await person.agent
        .post(`/api/groups/${group.id}/expenses`)
        .send({ transactionId: payment.id, memberIds: everyone });
      expect(res.status).toBe(201);
    }
    await share(asha, 'SPICE HUB'); // dinner
    await share(asha, 'ELECTRICITY');
    await share(asha, 'DAILY BASKET'); // groceries, the bank row
    await share(rohan, 'homefibre'); // broadband
    expect((await meera.agent.get(`/api/groups/${group.id}/expenses`)).body.expenses).toHaveLength(4);

    // The balances match docs/PLAN.md.
    expect(await balances()).toEqual({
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

    // Meera and Rohan pay the suggested amounts.
    for (const [payer, amountPaise] of [
      [meera, 194183],
      [rohan, 74183],
    ]) {
      const paid = await payer.agent
        .post(`/api/groups/${group.id}/settlements`)
        .send({ from: payer.id, to: asha.id, amountPaise });
      expect(paid.status).toBe(201);
    }

    // At the end, every balance is 0 and there are no suggested payments.
    const end = await balances();
    expect(end.balances.map((b) => b.balancePaise)).toEqual([0, 0, 0]);
    expect(end.suggestedPayments).toEqual([]);
  });
});
