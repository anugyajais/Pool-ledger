import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { Loading } from './ui.jsx';

/** Shows its pages only to someone logged in. Anyone else goes to /login, which brings them back here after. */
export default function RequireAuth() {
  const { checking, user } = useAuth();
  const location = useLocation();

  if (checking) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
