/** Fills the page area of /admin and /staff while the next page loads. The menu stays in place. */
export function PanelLoading() {
  return (
    <div role="status" className="flex-1">
      <span className="sr-only">Loading…</span>
      <div aria-hidden>
        <div className="flex min-h-16 items-center border-b border-border bg-surface px-4 sm:px-6">
          <div className="skeleton h-6 w-40 rounded-sm" />
        </div>
        <div className="space-y-6 p-4 sm:p-6">
          <div className="skeleton h-10 w-64 max-w-full rounded-sm" />
          {[0, 1, 2].map((row) => <div key={row} className="skeleton h-32 rounded-sm" />)}
        </div>
      </div>
    </div>
  );
}
