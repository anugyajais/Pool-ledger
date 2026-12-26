import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import Modal from '../components/Modal.jsx';
import { Amount, Button, FormError, LoadState, Notice, PageTitle, cardClass } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatPaise } from '../lib/format.js';
import { combineLoads, useLoad } from '../lib/useLoad.js';

export default function Group() {
  const { id } = useParams();
  const group = useLoad(`/groups/${id}`);
  const balances = useLoad(`/groups/${id}/balances`);
  const expenses = useLoad(`/groups/${id}/expenses`);
  const all = combineLoads(group, balances, expenses);

  return (
    <>
      <Link to="/" className="text-sm text-teal-800 underline">
        All groups
      </Link>
      <div className="mt-3">
        <LoadState load={all}>
          {([groupData, balanceData, expenseData]) => (
            <GroupPage
              group={groupData.group}
              balances={balanceData.balances}
              suggestedPayments={balanceData.suggestedPayments}
              expenses={expenseData.expenses}
              onPaid={balances.refresh}
            />
          )}
        </LoadState>
      </div>
    </>
  );
}

function GroupPage({ group, balances, suggestedPayments, expenses, onPaid }) {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const nameOf = (userId) => group.members.find((m) => m.id === userId)?.name ?? 'Someone';
  const mine = balances.find((b) => b.userId === user.id);

  return (
    <>
      <PageTitle>{group.name}</PageTitle>

      {/* 1. My position in one line. */}
      <p className="mt-3 text-lg">
        <MyPosition balancePaise={mine?.balancePaise ?? 0} />
      </p>

      <div className="mt-4">
        <Notice>{message}</Notice>
      </div>

      {/* 2. Suggested payments. */}
      <section className={`${cardClass} mt-6`} aria-labelledby="suggested-heading">
        <h2 id="suggested-heading" className="text-lg font-semibold">
          Suggested payments
        </h2>
        <p className="text-sm text-stone-700">One way to settle everything up. Pay outside the app, then mark it as paid.</p>
        {suggestedPayments.length === 0 ? (
          <p className="mt-3 text-stone-700">Nobody needs to pay anyone right now.</p>
        ) : (
          <ul className="mt-3 divide-y divide-stone-200">
            {suggestedPayments.map((payment) => (
              <SuggestedPayment
                key={`${payment.from}-${payment.to}`}
                groupId={group.id}
                payment={payment}
                me={user.id}
                nameOf={nameOf}
                onPaid={(text) => {
                  setMessage(text);
                  onPaid();
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {/* 3. Everyone's balance. */}
      <section className={`${cardClass} mt-6`} aria-labelledby="balances-heading">
        <h2 id="balances-heading" className="text-lg font-semibold">
          Balances
        </h2>
        <ul className="mt-3 divide-y divide-stone-200">
          {balances.map((balance) => (
            <li key={balance.userId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
              <span className="min-w-0 break-words">
                {balance.name}
                {balance.userId === user.id && <span className="text-stone-600"> (you)</span>}
              </span>
              <BalanceWords balancePaise={balance.balancePaise} />
            </li>
          ))}
        </ul>
      </section>

      {/* 4. Shared expenses. */}
      <section className={`${cardClass} mt-6`} aria-labelledby="expenses-heading">
        <h2 id="expenses-heading" className="text-lg font-semibold">
          Shared expenses
        </h2>
        {expenses.length === 0 ? (
          <p className="mt-3 text-stone-700">
            No shared expenses yet. Share a payment from your{' '}
            <Link to="/inbox" className="text-teal-800 underline">
              inbox
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-stone-200">
            {expenses.map((expense) => {
              const myShare = expense.shares.find((share) => share.userId === user.id);
              return (
                // On a phone the amounts go below the description, so long names are not cut in half.
                <li key={expense.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0 sm:flex-1">
                    <p className="font-medium break-words">{expense.description || 'No description'}</p>
                    <p className="text-sm text-stone-600">
                      {formatDate(expense.occurredOn)} · Paid by {expense.paidBy === user.id ? 'you' : nameOf(expense.paidBy)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-right sm:block">
                    <Amount paise={expense.amountPaise} className="order-last text-lg" />
                    <p className="text-sm text-stone-700">
                      {myShare ? (
                        <>
                          Your share <Amount paise={myShare.sharePaise} className="font-normal" />
                        </>
                      ) : (
                        'You are not in this split'
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Then the members and the invite code. */}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className={cardClass} aria-labelledby="members-heading">
          <h2 id="members-heading" className="text-lg font-semibold">
            Members
          </h2>
          <ul className="mt-2 space-y-1">
            {group.members.map((member) => (
              <li key={member.id} className="break-words">
                {member.name}
              </li>
            ))}
          </ul>
        </section>
        <InviteCode code={group.inviteCode} />
      </div>
    </>
  );
}

function MyPosition({ balancePaise }) {
  if (balancePaise > 0) {
    return (
      <>
        You get back <Amount paise={balancePaise} />
      </>
    );
  }
  if (balancePaise < 0) {
    return (
      <>
        You owe <Amount paise={balancePaise} />
      </>
    );
  }
  return 'You are settled up';
}

/** Never colour alone: the words say which way the money goes. */
function BalanceWords({ balancePaise }) {
  if (balancePaise === 0) return <span className="text-stone-700">settled up</span>;
  return (
    <span className="text-right whitespace-nowrap">
      <span className="text-stone-700">{balancePaise > 0 ? 'gets back' : 'owes'} </span>
      <Amount paise={balancePaise} />
    </span>
  );
}

/** "Meera pays Asha ₹1,941.83", with "Mark as paid" only for the payer or the receiver. */
function SuggestedPayment({ groupId, payment, me, nameOf, onPaid }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  let sentence = `${nameOf(payment.from)} pays ${nameOf(payment.to)}`;
  if (payment.from === me) sentence = `You pay ${nameOf(payment.to)}`;
  if (payment.to === me) sentence = `${nameOf(payment.from)} pays you`;
  const canMark = payment.from === me || payment.to === me;

  async function markAsPaid() {
    setBusy(true);
    setError(null);
    try {
      await api(`/groups/${groupId}/settlements`, {
        method: 'POST',
        body: { from: payment.from, to: payment.to, amountPaise: payment.amountPaise },
      });
      setConfirming(false);
      onPaid(`Recorded a payment of ${formatPaise(payment.amountPaise)} from ${nameOf(payment.from)} to ${nameOf(payment.to)}.`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <span className="min-w-0 break-words">
        {sentence} <Amount paise={payment.amountPaise} />
      </span>
      {canMark && (
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Mark as paid
        </Button>
      )}
      <Modal open={confirming} onClose={() => setConfirming(false)} canClose={!busy} title="Mark as paid?">
        <p className="break-words">
          {sentence} {formatPaise(payment.amountPaise)}. This cannot be undone in the app.
        </p>
        <div className="mt-3">
          <FormError error={error} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button busy={busy} busyText="Saving…" onClick={markAsPaid}>
            Yes, mark as paid
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </Modal>
    </li>
  );
}

function InviteCode({ code }) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Invite code copied.');
    } catch {
      // The clipboard needs a secure page (https or localhost) and permission.
      setMessage('Could not copy. Select the code and copy it by hand.');
    }
  }

  return (
    <section className={cardClass} aria-labelledby="invite-heading">
      <h2 id="invite-heading" className="text-lg font-semibold">
        Invite code
      </h2>
      <p className="mt-1 text-sm text-stone-700">Anyone with this code can join the group.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="rounded bg-stone-100 px-2 py-1 text-lg tracking-widest select-all">{code}</code>
        <Button variant="secondary" onClick={copy}>
          Copy
        </Button>
      </div>
      <div className="mt-3">
        <Notice>{message}</Notice>
      </div>
    </section>
  );
}
