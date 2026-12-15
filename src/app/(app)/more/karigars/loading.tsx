export default function KarigarsLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-40 animate-pulse rounded-full bg-muted" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
      </div>
    </div>
  );
}
