import { Link } from 'react-router';

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-teal-800 underline">Go back home</Link>
    </>
  );
}
