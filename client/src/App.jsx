import { Route, Routes } from 'react-router';
import Layout from './components/Layout.jsx';
import NotFound from './pages/NotFound.jsx';
import Status from './pages/Status.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Status />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
