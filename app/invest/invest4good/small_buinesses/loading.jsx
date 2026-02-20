export default function Loading() {
  return (
    <div className="container mx-auto px-6 pb-16 pt-24">
      <div className="animate-pulse space-y-6">
        <div className="h-6 w-40 rounded bg-slate-200" />
        <div className="h-10 w-80 rounded bg-slate-200" />
        <div className="h-4 w-64 rounded bg-slate-200" />
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-48 rounded-3xl bg-slate-200" />
          ))}
        </div>
      </div>
    </div>
  );
}
