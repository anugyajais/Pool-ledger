import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { Button } from './ui.jsx';

const navLinkClass = ({ isActive }) =>
  `rounded px-1 py-1 text-sm ${isActive ? 'font-semibold text-teal-800 underline underline-offset-4' : 'text-stone-700 hover:text-teal-800'}`;

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  async function handleLogout() {
    setLeaving(true);
    try {
      await logout();
    } finally {
      setLeaving(false);
      navigate('/login', { replace: true });
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        {/* Wraps onto two lines on a phone instead of scrolling sideways. */}
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:gap-x-6">
          <Link to="/" className="text-lg font-semibold text-teal-800">
            PoolLedger
          </Link>
          {user && (
            <>
              <nav aria-label="Main" className="order-last flex w-full gap-5 sm:order-none sm:w-auto">
                <NavLink to="/" end className={navLinkClass}>
                  Groups
                </NavLink>
                <NavLink to="/inbox" className={navLinkClass}>
                  Inbox
                </NavLink>
                <NavLink to="/import" className={navLinkClass}>
                  Import
                </NavLink>
              </nav>
              <div className="ml-auto flex min-w-0 items-center gap-3">
                <span className="max-w-[5.5rem] truncate sm:max-w-[9rem] text-sm text-stone-700" title={user.name}>
                  {user.name}
                </span>
                <Button variant="secondary" busy={leaving} busyText="Logging out…" onClick={handleLogout}>
                  Log out
                </Button>
              </div>
            </>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
