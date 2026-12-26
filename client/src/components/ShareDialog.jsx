import { useId, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { useLoad } from '../lib/useLoad.js';
import Modal from './Modal.jsx';
import { Amount, Button, FormError, LoadState } from './ui.jsx';

/** "Share": choose a group, then the people (everyone ticked at first), and see roughly what each pays. */
export default function ShareDialog({ payment, onClose, onShared }) {
  return (
    <Modal open={payment !== null} onClose={onClose} title="Share this payment">
      {payment && <ShareForm payment={payment} onClose={onClose} onShared={onShared} />}
    </Modal>
  );
}

function ShareForm({ payment, onClose, onShared }) {
  const groups = useLoad('/groups');

  return (
    <>
      <p className="break-words">
        {payment.description || 'No description'}, {formatDate(payment.occurredOn)}: <Amount paise={payment.amountPaise} />
      </p>
      <div className="mt-4">
        <LoadState
          load={groups}
          isEmpty={(data) => data.groups.length === 0}
          empty={
            <p>
              You are not in a group yet.{' '}
              <Link to="/" className="text-teal-800 underline">
                Create or join a group
              </Link>{' '}
              first.
            </p>
          }
        >
          {(data) => <ChooseGroupAndPeople payment={payment} groups={data.groups} onClose={onClose} onShared={onShared} />}
        </LoadState>
      </div>
      {groups.status !== 'ready' || groups.data?.groups.length === 0 ? (
        <div className="mt-4">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : null}
    </>
  );
}

function ChooseGroupAndPeople({ payment, groups, onClose, onShared }) {
  const groupFieldId = useId();
  const peopleErrorId = useId();
  // With only one group there is nothing to choose, so it is picked already.
  const [groupId, setGroupId] = useState(groups.length === 1 ? groups[0].id : '');
  // null means "everyone in the group", which is what a new choice of group starts with.
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const group = groups.find((g) => g.id === groupId);
  const memberIds = picked ?? group?.members.map((m) => m.id) ?? [];

  function chooseGroup(id) {
    setGroupId(id);
    setPicked(null);
    setError(null);
  }

  function togglePerson(id) {
    setPicked(memberIds.includes(id) ? memberIds.filter((m) => m !== id) : [...memberIds, id]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/groups/${group.id}/expenses`, {
        method: 'POST',
        body: { transactionId: payment.id, memberIds },
      });
      onShared(group.name);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const peopleError = group && memberIds.length === 0 ? 'Tick at least one person.' : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor={groupFieldId} className="block text-sm font-medium text-stone-800">
          Group
        </label>
        <select
          id={groupFieldId}
          value={groupId}
          onChange={(event) => chooseGroup(event.target.value)}
          className="mt-1 block w-full min-w-0 rounded-md border border-stone-300 bg-white px-3 py-2 text-base"
        >
          <option value="">Choose a group</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {group && (
        <fieldset aria-describedby={peopleError ? peopleErrorId : undefined}>
          <legend className="text-sm font-medium text-stone-800">Who shares the cost</legend>
          <ul className="mt-1 space-y-1">
            {group.members.map((member) => (
              <li key={member.id}>
                <label className="flex items-center gap-2 break-words">
                  <input
                    type="checkbox"
                    checked={memberIds.includes(member.id)}
                    onChange={() => togglePerson(member.id)}
                  />
                  {member.name}
                </label>
              </li>
            ))}
          </ul>
          {peopleError && (
            <p id={peopleErrorId} className="mt-1 text-sm text-red-800">
              {peopleError}
            </p>
          )}
        </fieldset>
      )}

      {group && memberIds.length > 0 && (
        <p className="text-sm text-stone-800">
          Each person pays about <Amount paise={Math.round(payment.amountPaise / memberIds.length)} />. The exact split
          gives any leftover paise to the people who joined first.
        </p>
      )}

      <FormError error={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={busy} busyText="Sharing…" disabled={!group || memberIds.length === 0}>
          Share
        </Button>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
