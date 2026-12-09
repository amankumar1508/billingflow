"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div>
      <h1>Could not load this page</h1>
      <p className="mb-3">Check MONGODB_URI in .env.local and that your database is reachable.</p>
      <button onClick={reset}>Try again</button>
    </div>
  );
}
