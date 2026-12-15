import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getKarigarDetail } from "@/features/karigars/actions";
import { KarigarDetailClient } from "@/features/karigars/components/karigar-detail-client";

async function KarigarDetailLoader({ id }: { id: string }) {
  await connection();
  const data = await getKarigarDetail(id);
  if (!data) notFound();
  return <KarigarDetailClient data={data} />;
}

export default async function KarigarDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded-full bg-muted" />
          <div className="h-32 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <KarigarDetailLoader id={id} />
    </Suspense>
  );
}
