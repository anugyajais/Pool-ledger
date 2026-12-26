import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, Field, FormError, LoadState, PageTitle, cardClass, fieldErrorsFrom } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/useLoad.js';

export default function Groups() {
  const groups = useLoad('/groups');

  return (
    <>
      <PageTitle>Your groups</PageTitle>
      <section className="mt-6" aria-label="Your groups">
        <LoadState
          load={groups}
          isEmpty={(data) => data.groups.length === 0}
          empty="You are not in a group yet. Create one below, or join one with an invite code from a friend."
        >
          {(data) => (
            <ul className="space-y-3">
              {data.groups.map((group) => (
                <li key={group.id} className={cardClass}>
                  <Link to={`/groups/${group.id}`} className="font-semibold break-words text-teal-800 underline">
                    {group.name}
                  </Link>
                  <p className="mt-1 text-sm break-words text-stone-700">
                    {group.members.map((member) => member.name).join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </LoadState>
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <GroupForm
          title="Create a group"
          fieldName="name"
          label="Group name"
          placeholder="Flat 12"
          button="Create group"
          busyText="Creating…"
          send={(name) => api('/groups', { method: 'POST', body: { name } })}
        />
        <GroupForm
          title="Join a group"
          fieldName="inviteCode"
          label="Invite code"
          hint="Ask someone in the group for it."
          button="Join group"
          busyText="Joining…"
          send={(inviteCode) => api('/groups/join', { method: 'POST', body: { inviteCode } })}
        />
      </div>
    </>
  );
}

/** One small form with one field. After it succeeds, the group opens. */
function GroupForm({ title, fieldName, label, hint, placeholder, button, busyText, send }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get(fieldName);
    setBusy(true);
    setError(null);
    try {
      const { group } = await send(value);
      navigate(`/groups/${group.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} space-y-3`} noValidate>
      <h2 className="text-lg font-semibold">{title}</h2>
      <Field
        label={label}
        name={fieldName}
        hint={hint}
        placeholder={placeholder}
        autoComplete="off"
        required
        error={fieldErrorsFrom(error)[fieldName]}
      />
      <FormError error={error} />
      <Button type="submit" busy={busy} busyText={busyText}>
        {button}
      </Button>
    </form>
  );
}
