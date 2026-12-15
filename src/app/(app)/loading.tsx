export default function AppLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-44 animate-pulse rounded-full bg-muted" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
        <div className="col-span-2 h-24 animate-pulse rounded-[24px] bg-muted sm:col-span-1" />
      </div>
      <div className="h-48 w-full animate-pulse rounded-[24px] bg-muted" />
    </div>
  );
}
