import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, LoadState, Notice, PageTitle, cardClass } from '../components/ui.jsx';
import { useLoad } from '../lib/useLoad.js';

export default function Group() {
  const { id } = useParams();
  const group = useLoad(`/groups/${id}`);

  return (
    <>
      <Link to="/" className="text-sm text-teal-800 underline">
        All groups
      </Link>
      <div className="mt-3">
        <LoadState load={group}>{(data) => <GroupDetails group={data.group} />}</LoadState>
      </div>
    </>
  );
}

function GroupDetails({ group }) {
  return (
    <>
      <PageTitle>{group.name}</PageTitle>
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
