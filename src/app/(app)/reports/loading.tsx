export default function ReportsLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="h-8 w-32 animate-pulse rounded-full bg-muted" />
        <div className="h-12 w-40 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="h-28 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-28 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-28 animate-pulse rounded-[24px] bg-muted" />
      </div>
      <div className="h-64 w-full animate-pulse rounded-[24px] bg-muted" />
    </div>
  );
}
