export default function JewelleryLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-36 animate-pulse rounded-full bg-muted" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
        <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
      </div>
      <div className="h-56 w-full animate-pulse rounded-[24px] bg-muted" />
    </div>
  );
}
