import "./analytics.css";

export default function LoadingAnalytics() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-shell analytics-page"
      aria-busy="true"
    >
      <h1>Product adoption</h1>
      <p role="status">Loading analytics…</p>
      <div className="analytics-skeleton" aria-hidden="true">
        <div />
        <div />
        <div />
      </div>
    </main>
  );
}
