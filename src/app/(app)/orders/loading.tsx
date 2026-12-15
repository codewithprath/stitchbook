export default function OrdersLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="h-8 w-32 animate-pulse rounded-full bg-muted" />
        <div className="h-12 w-32 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="h-11 w-full animate-pulse rounded-full bg-muted" />
      <div className="space-y-3">
        <div className="h-32 w-full animate-pulse rounded-[24px] bg-muted" />
        <div className="h-32 w-full animate-pulse rounded-[24px] bg-muted" />
      </div>
    </div>
  );
}
