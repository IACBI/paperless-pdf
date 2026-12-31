import { Link } from 'react-router';

export default function NotFound() {
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-3 text-lg text-muted">There is no tool at this address.</p>
      <Link to="/" className="link mt-6 inline-block">
        Back to all tools
      </Link>
    </div>
  );
}
