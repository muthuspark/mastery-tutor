"use client";
export default function AnalyticsError({ reset }: { reset: () => void }) {
  return (
    <main id="main-content" tabIndex={-1} className="page-shell">
      <h1>Product adoption</h1>
      <p role="alert">Could not load analytics. Try again.</p>
      <button onClick={reset} className="button-secondary">
        Try again
      </button>
    </main>
  );
}
