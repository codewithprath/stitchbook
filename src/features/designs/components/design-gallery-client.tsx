"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Presentation,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getGarmentLabel } from "@/features/measurements/utils";
import type { GarmentTypeRecord } from "@/features/measurements/types";
import type { GalleryPhotoItem } from "@/features/designs/types";

export function DesignGalleryClient({
  photos,
  garmentTypes,
}: {
  photos: GalleryPhotoItem[];
  garmentTypes: GarmentTypeRecord[];
}) {
  const [garmentFilter, setGarmentFilter] = useState<string>("all");
  const [detailItem, setDetailItem] = useState<GalleryPhotoItem | null>(null);
  const [slideshowIndex, setSlideshowIndex] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  const filtered = useMemo(() => {
    if (garmentFilter === "all") return photos;
    return photos.filter((p) => p.garment_type === garmentFilter);
  }, [photos, garmentFilter]);

  useEffect(() => {
    if (slideshowIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSlideshowIndex(null);
      } else if (e.key === "ArrowRight") {
        setSlideshowIndex((i) =>
          i === null ? null : (i + 1) % filtered.length
        );
      } else if (e.key === "ArrowLeft") {
        setSlideshowIndex((i) =>
          i === null ? null : (i - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [slideshowIndex, filtered.length]);

  const currentSlide =
    slideshowIndex !== null && filtered[slideshowIndex]
      ? filtered[slideshowIndex]
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Design Gallery
          </h1>
          <p className="text-sm text-muted-foreground">
            Finished pieces across all orders ({filtered.length})
          </p>
        </div>

        {filtered.length > 0 && (
          <Button
            type="button"
            onClick={() => setSlideshowIndex(0)}
            className="min-h-[48px] gap-2"
          >
            <Presentation className="h-4 w-4 text-[#D4AF37]" />
            Show to customer
          </Button>
        )}
      </div>

      {/* Garment filter pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setGarmentFilter("all")}
          className={`min-h-[40px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
            garmentFilter === "all"
              ? "border-[#7A1F48] bg-[#7A1F48] text-white"
              : "border-border bg-card text-foreground hover:bg-accent"
          }`}
        >
          All
        </button>
        {garmentTypes
          .filter((g) => g.is_active)
          .map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGarmentFilter(g.key)}
              className={`min-h-[40px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
                garmentFilter === g.key
                  ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {g.label}
            </button>
          ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-10 text-center">
          <Images className="h-10 w-10 text-[#B84C74]" />
          <p className="font-heading text-lg font-semibold">
            No finished-piece photos yet
          </p>
          <p className="text-sm text-muted-foreground">
            Upload a photo labeled &ldquo;Finished&rdquo; on any order item to
            showcase it here.
          </p>
        </Card>
      ) : (
        /* Phone: 2-column masonry; Desktop: 4-column masonry */
        <div className="columns-2 gap-3 space-y-3 lg:columns-4">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDetailItem(item)}
              className="group block w-full break-inside-avoid overflow-hidden rounded-[24px] border border-border bg-card text-left shadow-[0_4px_16px_rgba(122,31,72,0.05)] transition-shadow hover:shadow-md"
            >
              <div className="relative w-full overflow-hidden bg-muted/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={
                    item.description ||
                    getGarmentLabel(item.garment_type, garmentTypes)
                  }
                  className="w-full h-auto object-cover transition-transform group-hover:scale-[1.03]"
                />
                <Badge
                  variant="secondary"
                  className="absolute bottom-2 left-2 rounded-full bg-card/90 text-foreground text-xs"
                >
                  {getGarmentLabel(item.garment_type, garmentTypes)}
                </Badge>
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-semibold text-foreground">
                  #{item.order_no} · {item.customer_name}
                </p>
                {item.description && (
                  <p className="truncate text-xs text-muted-foreground">
                    {item.description}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Tapping photo opens Detail with Order Link */}
      <Dialog
        open={Boolean(detailItem)}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-[24px]">
          {detailItem && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {getGarmentLabel(detailItem.garment_type, garmentTypes)}
                </DialogTitle>
                <DialogDescription>
                  Order #{detailItem.order_no} · {detailItem.customer_name}
                </DialogDescription>
              </DialogHeader>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={detailItem.url}
                alt={
                  detailItem.description ||
                  getGarmentLabel(detailItem.garment_type, garmentTypes)
                }
                className="max-h-[55dvh] w-full rounded-2xl object-contain bg-muted/40"
              />

              {detailItem.description && (
                <p className="text-sm text-muted-foreground">
                  {detailItem.description}
                </p>
              )}

              <Link
                href={`/orders/${detailItem.order_id}`}
                className={buttonVariants({
                  className: "w-full min-h-[48px] gap-2",
                })}
              >
                <ExternalLink className="h-4 w-4" />
                Open Order #{detailItem.order_no}
              </Link>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Full-screen Dark Plum Customer Slideshow with Gold Exit button */}
      {currentSlide && slideshowIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#180B12] text-[#FFF6EE]"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const diff = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(diff) > 40) {
              if (diff < 0) {
                setSlideshowIndex((slideshowIndex + 1) % filtered.length);
              } else {
                setSlideshowIndex(
                  (slideshowIndex - 1 + filtered.length) % filtered.length
                );
              }
            }
          }}
        >
          <div className="flex items-center justify-between px-4 py-3.5">
            <div>
              <p className="font-heading text-base font-semibold">
                {getGarmentLabel(currentSlide.garment_type)}
                {currentSlide.description
                  ? ` — ${currentSlide.description}`
                  : ""}
              </p>
              <p className="text-xs text-[#C9B2BC]">
                {slideshowIndex + 1} of {filtered.length} · Swipe left or right
                to browse
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSlideshowIndex(null)}
              className="gap-1.5 font-semibold"
            >
              <X className="h-4 w-4" />
              Exit
            </Button>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-hidden px-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentSlide.url}
              alt={
                currentSlide.description ||
                getGarmentLabel(currentSlide.garment_type)
              }
              className="max-h-full max-w-full rounded-2xl object-contain"
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setSlideshowIndex(
                  (slideshowIndex - 1 + filtered.length) % filtered.length
                )
              }
              className="min-h-[52px] flex-1 gap-2 border-[#3B1E2D] bg-[#24111B] text-[#FFF6EE] hover:bg-[#361928]"
            >
              <ChevronLeft className="h-5 w-5" />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setSlideshowIndex((slideshowIndex + 1) % filtered.length)
              }
              className="min-h-[52px] flex-1 gap-2 border-[#3B1E2D] bg-[#24111B] text-[#FFF6EE] hover:bg-[#361928]"
            >
              Next
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
