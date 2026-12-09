import { Suspense } from "react";
import { connection } from "next/server";
import { listGalleryPhotos } from "@/features/designs/actions";
import { listGarmentTypes } from "@/features/measurements/actions";
import { DesignGalleryClient } from "@/features/designs/components/design-gallery-client";

async function GalleryLoader() {
  await connection();
  const [photos, garmentTypes] = await Promise.all([
    listGalleryPhotos(),
    listGarmentTypes({ includeInactive: true }),
  ]);
  return <DesignGalleryClient photos={photos} garmentTypes={garmentTypes} />;
}

export default function GalleryPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="aspect-square animate-pulse rounded-xl bg-stone-200" />
            <div className="aspect-square animate-pulse rounded-xl bg-stone-200" />
          </div>
        </div>
      }
    >
      <GalleryLoader />
    </Suspense>
  );
}

