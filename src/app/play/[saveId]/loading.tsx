export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-6">
      <div className="h-3 w-40 rounded bg-sunken" />
      <div className="h-10 w-2/3 rounded bg-sunken" />
      <div className="space-y-3 pt-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded bg-sunken/70" />
        ))}
      </div>
    </div>
  );
}
