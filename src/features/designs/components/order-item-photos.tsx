"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Image as ImageIcon, PenTool, Plus, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { compressImageFile } from "@/lib/image-compress";
import { createClient } from "@/lib/supabase/client";
import {
  deleteOrderItemPhoto,
  saveOrderItemPhoto,
} from "@/features/designs/actions";
import { SketchCanvasDialog } from "@/features/designs/components/sketch-canvas-dialog";
import type { OrderItemPhotoRow, PhotoLabel } from "@/features/designs/types";

const SHORT_LABELS: Array<{ value: PhotoLabel; short: string }> = [
  { value: "fabric_swatch", short: "Fabric" },
  { value: "reference_design", short: "Reference" },
  { value: "finished_piece", short: "Finished" },
];

function getShortLabel(label: string): string {
  switch (label) {
    case "fabric_swatch":
      return "Fabric";
    case "reference_design":
      return "Reference";
    case "finished_piece":
      return "Finished";
    case "sketch":
      return "Sketch";
    default:
      return label;
  }
}

type OrderItemPhotosProps = {
  orderId: string;
  orderItemId: string;
  photos: OrderItemPhotoRow[];
};

export function OrderItemPhotos({
  orderId,
  orderItemId,
  photos,
}: OrderItemPhotosProps) {
  const router = useRouter();
  const [selectedLabel, setSelectedLabel] =
    useState<PhotoLabel>("reference_design");
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [sketchOpen, setSketchOpen] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<OrderItemPhotoRow | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (files.length === 0) return;

    setError(null);
    startTransition(async () => {
      const supabase = createClient();

      for (const file of files) {
        try {
          const compressed = await compressImageFile(file);
          const path = `${orderId}/${orderItemId}/${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 7)}.jpg`;

          const { error: uploadError } = await supabase.storage
            .from("order-photos")
            .upload(path, compressed, {
              contentType: "image/jpeg",
              upsert: false,
            });

          if (uploadError) {
            setError(uploadError.message);
            return;
          }

          const {
            data: { publicUrl },
          } = supabase.storage.from("order-photos").getPublicUrl(path);

          const res = await saveOrderItemPhoto({
            orderItemId,
            orderId,
            url: publicUrl,
            storagePath: path,
            label: selectedLabel,
          });

          if (!res.ok) {
            setError(res.error ?? "Could not save photo.");
            return;
          }
        } catch {
          setError("Could not process image. Please try another photo.");
          return;
        }
      }

      setAddSheetOpen(false);
      router.refresh();
    });
  }

  function handleDelete(photo: OrderItemPhotoRow) {
    setError(null);
    startTransition(async () => {
      const res = await deleteOrderItemPhoto({
        photoId: photo.id,
        storagePath: photo.storage_path,
        orderId,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not delete photo.");
        return;
      }
      if (previewPhoto?.id === photo.id) {
        setPreviewPhoto(null);
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 border-t border-border pt-3">
      {/* Thumbnails + Dashed "+ Add photo" Tile */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group relative overflow-hidden rounded-[20px] border border-border bg-muted/40"
          >
            <button
              type="button"
              onClick={() => setPreviewPhoto(photo)}
              className="block aspect-square w-full overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={getShortLabel(photo.label)}
                className="h-full w-full object-cover"
              />
            </button>
            <Badge
              variant="secondary"
              className="absolute bottom-1.5 left-1.5 rounded-full bg-card/90 text-foreground text-[10px] px-2 py-0.5 shadow-sm"
            >
              {getShortLabel(photo.label)}
            </Badge>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleDelete(photo)}
              aria-label="Delete photo"
              className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#180B12]/70 text-white hover:bg-[#180B12]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {/* Dashed "+ Add photo" tile */}
        <button
          type="button"
          onClick={() => setAddSheetOpen(true)}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded-[20px] border-2 border-dashed border-[#D4AF37]/70 bg-[#FFF9F4] dark:bg-[#2E1522] p-2 text-center text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:bg-accent/50"
        >
          <Plus className="h-5 w-5 text-[#D4AF37]" />
          <span>Add photo</span>
        </button>
      </div>

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => setSketchOpen(true)}
          className="gap-1.5"
        >
          <PenTool className="h-4 w-4 text-[#7A1F48] dark:text-[#F3B7CE]" />
          Draw sketch
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-[#EF4444]">
          {error}
        </p>
      )}

      {/* Add Photo Sheet (Label + Camera / Gallery) */}
      <Dialog open={addSheetOpen} onOpenChange={setAddSheetOpen}>
        <DialogContent className="sm:max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle>Add Photo</DialogTitle>
            <DialogDescription>
              Choose a label, then capture with camera or pick from gallery.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {SHORT_LABELS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedLabel(opt.value)}
                  className={`min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-colors ${
                    selectedLabel === opt.value
                      ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                      : "border-border bg-card text-foreground"
                  }`}
                >
                  {opt.short}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#7A1F48] px-4 text-sm font-semibold text-white hover:bg-[#64183A]">
                <Camera className="h-4 w-4 text-[#D4AF37]" />
                <span>{isPending ? "Uploading..." : "Camera"}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={isPending}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <label className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-4 text-sm font-semibold text-[#2A1620] hover:bg-[#C39E2B]">
                <ImageIcon className="h-4 w-4" />
                <span>{isPending ? "Uploading..." : "Gallery"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isPending}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <SketchCanvasDialog
        open={sketchOpen}
        onOpenChange={setSketchOpen}
        orderId={orderId}
        orderItemId={orderItemId}
      />

      {/* Full-Screen Photo Viewer */}
      {previewPhoto && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#180B12]/95 text-[#FFF6EE] p-4">
          <div className="flex items-center justify-between">
            <Badge className="rounded-full bg-[#B84C74] text-white">
              {getShortLabel(previewPhoto.label)}
            </Badge>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPreviewPhoto(null)}
              className="gap-1.5 font-semibold"
            >
              <X className="h-4 w-4" />
              Close
            </Button>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-hidden py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewPhoto.url}
              alt={getShortLabel(previewPhoto.label)}
              className="max-h-full max-w-full rounded-2xl object-contain"
            />
          </div>

          <div className="flex justify-center">
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={() => handleDelete(previewPhoto)}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Delete photo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
