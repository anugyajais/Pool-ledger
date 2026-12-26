import { Route, Routes } from 'react-router';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Group from './pages/Group.jsx';
import Groups from './pages/Groups.jsx';
import Import from './pages/Import.jsx';
import Inbox from './pages/Inbox.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Register from './pages/Register.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        {/* Everything below needs a login. */}
        <Route element={<RequireAuth />}>
          <Route index element={<Groups />} />
          <Route path="groups/:id" element={<Group />} />
          <Route path="import" element={<Import />} />
          <Route path="inbox" element={<Inbox />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
