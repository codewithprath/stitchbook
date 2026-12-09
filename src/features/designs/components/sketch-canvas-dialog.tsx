"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eraser, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { saveOrderItemPhoto } from "@/features/designs/actions";

type TemplateKey = "front_neck" | "back_neck" | "sleeve" | "blank";

type Stroke = {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
};

const TEMPLATES: Array<{ key: TemplateKey; label: string }> = [
  { key: "front_neck", label: "Front neck" },
  { key: "back_neck", label: "Back neck" },
  { key: "sleeve", label: "Sleeve" },
  { key: "blank", label: "Blank" },
];

const COLORS = [
  { hex: "#7A1F48", label: "Plum" },
  { hex: "#B84C74", label: "Rose" },
  { hex: "#D4AF37", label: "Gold" },
  { hex: "#2A1620", label: "Black" },
  { hex: "#FFFDF8", label: "Eraser", isEraser: true },
];

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 720;

function drawTemplate(ctx: CanvasRenderingContext2D, template: TemplateKey) {
  ctx.save();
  ctx.strokeStyle = "rgba(212, 175, 55, 0.55)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);

  if (template === "front_neck" || template === "back_neck") {
    ctx.beginPath();
    ctx.moveTo(140, 120);
    ctx.lineTo(220, 105);
    if (template === "front_neck") {
      ctx.quadraticCurveTo(300, 280, 380, 105);
    } else {
      ctx.quadraticCurveTo(300, 410, 380, 105);
    }
    ctx.lineTo(460, 120);
    ctx.quadraticCurveTo(425, 270, 480, 330);
    ctx.lineTo(450, 610);
    ctx.lineTo(150, 610);
    ctx.lineTo(120, 330);
    ctx.quadraticCurveTo(175, 270, 140, 120);
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.moveTo(300, 200);
    ctx.lineTo(300, 610);
    ctx.stroke();
  } else if (template === "sleeve") {
    ctx.beginPath();
    ctx.moveTo(120, 260);
    ctx.bezierCurveTo(210, 90, 390, 90, 480, 260);
    ctx.lineTo(435, 580);
    ctx.lineTo(165, 580);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  if (stroke.points.length === 0) return;
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (stroke.points.length === 1) {
    ctx.beginPath();
    ctx.arc(
      stroke.points[0].x,
      stroke.points[0].y,
      stroke.width / 2,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

type SketchCanvasDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderId: string;
  orderItemId: string;
};

export function SketchCanvasDialog({
  open,
  onOpenChange,
  orderId,
  orderItemId,
}: SketchCanvasDialogProps) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);

  const [template, setTemplate] = useState<TemplateKey>("front_neck");
  const [color, setColor] = useState<string>("#7A1F48");
  const [thickness, setThickness] = useState<number>(6);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const redraw = useCallback(
    (currentStrokes: Stroke[], currentActive: Stroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Cream canvas
      ctx.fillStyle = "#FFFDF8";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      drawTemplate(ctx, template);

      for (const s of currentStrokes) {
        drawStroke(ctx, s);
      }
      if (currentActive) {
        drawStroke(ctx, currentActive);
      }
    },
    [template]
  );

  useEffect(() => {
    if (open) {
      redraw(strokes, activeStrokeRef.current);
    }
  }, [open, strokes, template, redraw]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    const stroke: Stroke = {
      color,
      width: color === "#FFFDF8" ? Math.max(thickness * 2.5, 18) : thickness,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    redraw(strokes, stroke);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeStrokeRef.current) return;
    const pt = getPoint(e);
    activeStrokeRef.current.points.push(pt);
    redraw(strokes, activeStrokeRef.current);
  }

  function handlePointerUp() {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setStrokes([]);
      activeStrokeRef.current = null;
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  function handleSave() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError(null);

    startTransition(async () => {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );
      if (!blob) {
        setError("Could not export sketch.");
        return;
      }

      const path = `${orderId}/${orderItemId}/sketch-${Date.now()}.png`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("order-photos")
        .upload(path, blob, { contentType: "image/png", upsert: false });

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
        label: "sketch",
      });

      if (!res.ok) {
        setError(res.error ?? "Could not save sketch.");
        return;
      }

      handleOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-lg rounded-[24px]">
        <DialogHeader>
          <DialogTitle className="text-xl">Design Sketch</DialogTitle>
          <DialogDescription>
            Pick a blouse outline and draw with your finger or mouse.
          </DialogDescription>
        </DialogHeader>

        {/* Template picker row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {TEMPLATES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTemplate(t.key)}
              className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                template === t.key
                  ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Cream Portrait Canvas */}
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full max-w-[380px] aspect-[5/6] touch-none rounded-[24px] border border-[#E6D5B8] bg-[#FFFDF8] cursor-crosshair shadow-inner"
          />
        </div>

        {/* Floating Toolbar */}
        <div className="rounded-[24px] border border-border bg-card p-3.5 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {COLORS.map((c) => {
                const active = color === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setColor(c.hex)}
                    aria-label={c.label}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-transform ${
                      active
                        ? "scale-110 border-[#D4AF37] ring-2 ring-[#7A1F48]/40"
                        : "border-border"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  >
                    {c.isEraser && (
                      <Eraser className="h-4 w-4 text-[#2A1620]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-[120px]">
              <span className="text-xs font-medium text-muted-foreground">
                Size
              </span>
              <input
                type="range"
                min={2}
                max={18}
                value={thickness}
                onChange={(e) => setThickness(Number(e.target.value))}
                aria-label="Pen thickness"
                className="w-full accent-[#7A1F48]"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending || strokes.length === 0}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                className="gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                Undo
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending || strokes.length === 0}
                onClick={() => setStrokes([])}
                className="gap-1.5"
              >
                <Trash2 className="h-4 w-4" />
                Clear
              </Button>
            </div>

            <Button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="min-h-[44px] px-5"
            >
              {isPending ? "Saving..." : "Save sketch"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
