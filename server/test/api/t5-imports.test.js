import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { importCsv, importSms, inbox, sample, signUp } from '../helpers/people.js';
import { useTestDatabase } from '../helpers/testDatabase.js';

const HEADER = 'Date,Narration,Ref No,Debit,Credit';

// Remove `.skip` when you start T5.
describe('T5: imports', () => {
  useTestDatabase();
  const app = createApp();

  it('gives the expected results from docs/PLAN.md', async () => {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');

    const csv = await importCsv(asha, sample('asha-bank.csv'));
    expect(csv.status).toBe(201);
    expect(csv.body).toMatchObject({ added: 6, duplicates: 0, needsReview: 0, errors: [{ line: 8 }] });

    const sms = await importSms(asha, sample('asha-sms.txt'));
    expect(sms.status).toBe(201);
    expect(sms.body).toMatchObject({ added: 1, duplicates: 1, needsReview: 1, errors: [{ line: 4 }] });

    const other = await importSms(rohan, sample('rohan-sms.txt'));
    expect(other.body).toEqual({ added: 2, duplicates: 0, needsReview: 0, errors: [] });
  });

  it('shows an unsure payment next to the one it looks like', async () => {
    const asha = await signUp(app, 'Asha');
    await importCsv(asha, sample('asha-bank.csv'));
    await importSms(asha, sample('asha-sms.txt'));

    const [unsure] = await inbox(asha, 'needs_review');
    expect(unsure).toMatchObject({
      source: 'sms',
      description: 'DAILY BASKET',
      amountPaise: 87550,
      duplicateReason: 'similar_amount_and_date',
      duplicateOf: { source: 'csv', description: 'CARD-DAILY BASKET GROCERIES', occurredOn: '2026-12-20', amountPaise: 87550 },
    });
  });

  it('finds a repeated reference inside one import', async () => {
    const asha = await signUp(app, 'Asha');
    const res = await importCsv(asha, [HEADER, '18/12/2026,A,111,10,', '18/12/2026,A,111,10,'].join('\n'));
    expect(res.body).toMatchObject({ added: 1, duplicates: 1 });
  });

  it('keeps two similar payments without references from one file', async () => {
    const asha = await signUp(app, 'Asha');
    const res = await importCsv(asha, [HEADER, '18/12/2026,TEA,,20,', '18/12/2026,TEA,,20,'].join('\n'));
    expect(res.body).toMatchObject({ added: 2, needsReview: 0 });
  });

  it('never compares one person with another', async () => {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    await importSms(asha, sample('asha-sms.txt'));
    expect((await importSms(rohan, sample('asha-sms.txt'))).body).toMatchObject({ added: 3, duplicates: 0 });
  });

  it('refuses the same file twice, but only for the same person', async () => {
    const asha = await signUp(app, 'Asha');
    const rohan = await signUp(app, 'Rohan');
    await importCsv(asha, sample('asha-bank.csv'));
    const again = await importCsv(asha, sample('asha-bank.csv'), 'renamed.csv');
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('FILE_ALREADY_IMPORTED');
    expect(await inbox(asha)).toHaveLength(6);
    expect((await importCsv(rohan, sample('asha-bank.csv'))).status).toBe(201);
  });

  it('rejects bad files with a clear message and saves nothing', async () => {
    const asha = await signUp(app, 'Asha');

    const column = await importCsv(asha, 'Date,Narration\n18/12/2026,A');
    expect(column.status).toBe(400);
    expect(column.body.error.code).toBe('INVALID_FILE');
    expect(column.body.error.message).toMatch(/Ref No/);

    const quote = await importCsv(asha, `${HEADER}\n18/12/2026,"abc"def,1,10,`);
    expect(quote.status).toBe(400);
    expect(quote.body.error.code).toBe('INVALID_FILE');

    expect((await asha.agent.post('/api/imports/csv')).status).toBe(400);
    expect((await importCsv(asha, 'x'.repeat(1024 * 1024 + 1))).status).toBe(413);
    expect((await importSms(asha, '   ')).status).toBe(400);
    expect(await inbox(asha)).toEqual([]);
  });

  it('lets a corrected file be imported after a bad one', async () => {
    const asha = await signUp(app, 'Asha');
    await importCsv(asha, 'Date,Narration\n18/12/2026,A');
    expect((await importCsv(asha, sample('asha-bank.csv'))).status).toBe(201);
  });
});

describe('T5: private inbox', () => {
  useTestDatabase();
  const app = createApp();

  const decide = (person, id, decision) => person.agent.post(`/api/transactions/${id}/review`).send({ decision });
  const setStatus = (person, id, status) => person.agent.patch(`/api/transactions/${id}`).send({ status });

  async function ashaWithBothImports() {
    const asha = await signUp(app, 'Asha');
    await importCsv(asha, sample('asha-bank.csv'));
    await importSms(asha, sample('asha-sms.txt'));
    return asha;
  }

  it('needs a login', async () => {
    const { default: request } = await import('supertest');
    expect((await request(app).get('/api/transactions')).status).toBe(401);
  });

  it('lists the newest payment first', async () => {
    const asha = await ashaWithBothImports();
    const dates = (await inbox(asha)).map((t) => t.occurredOn);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('marks an unsure payment as a duplicate, or keeps it', async () => {
    const asha = await ashaWithBothImports();
    const [unsure] = await inbox(asha, 'needs_review');

    const res = await decide(asha, unsure.id, 'duplicate');
    expect(res.status).toBe(200);
    expect(res.body.transaction.status).toBe('duplicate');

    // The user can change their mind, which also covers payments that were hidden automatically.
    expect((await decide(asha, unsure.id, 'keep')).body.transaction.status).toBe('new');
  });

  it('hides a kept payment again, but never one that matched nothing', async () => {
    const asha = await ashaWithBothImports();
    const [hidden] = await inbox(asha, 'duplicate');
    await decide(asha, hidden.id, 'keep');
    expect((await decide(asha, hidden.id, 'duplicate')).body.transaction.status).toBe('duplicate');

    const unmatched = (await inbox(asha, 'new')).find((t) => t.duplicateOf === null);
    expect((await decide(asha, unmatched.id, 'duplicate')).status).toBe(409);
  });

  it('refuses a review of a payment that is not waiting for one', async () => {
    const asha = await ashaWithBothImports();
    const [fresh] = await inbox(asha, 'new');
    expect((await decide(asha, fresh.id, 'duplicate')).status).toBe(409);
  });

  it('marks a payment as personal and back again', async () => {
    const asha = await ashaWithBothImports();
    const [fresh] = await inbox(asha, 'new');
    expect((await setStatus(asha, fresh.id, 'personal')).body.transaction.status).toBe('personal');
    expect((await setStatus(asha, fresh.id, 'new')).body.transaction.status).toBe('new');
    expect((await setStatus(asha, fresh.id, 'shared')).status).toBe(400);
  });

  it('cannot skip the review by marking an unsure payment as new', async () => {
    const asha = await ashaWithBothImports();
    const [unsure] = await inbox(asha, 'needs_review');
    expect((await setStatus(asha, unsure.id, 'new')).status).toBe(409);
  });

  it('hides everything from everyone else', async () => {
    const asha = await ashaWithBothImports();
    const rohan = await signUp(app, 'Rohan');
    const [unsure] = await inbox(asha, 'needs_review');
    const [fresh] = await inbox(asha, 'new');
    expect(await inbox(rohan)).toEqual([]);
    expect((await decide(rohan, unsure.id, 'keep')).status).toBe(404);
    expect((await setStatus(rohan, fresh.id, 'personal')).status).toBe(404);
    expect((await setStatus(asha, 'not-an-id', 'personal')).status).toBe(404);
  });
});
