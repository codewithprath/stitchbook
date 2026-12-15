import { formatDateDDMMYYYY, formatINR, normalizeIndianPhone } from "@/lib/format";
import { getGarmentLabel } from "@/features/measurements/utils";
import { computeExtraLineTotal } from "@/features/orders/utils/totals";
import type { OrderDetailData } from "@/features/orders/types";
import type { BoutiqueSettings } from "@/features/settings/types";

export function buildUpiUri(
  upiId: string,
  boutiqueName: string,
  amount: number,
  orderNo: number
): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: boutiqueName.trim() || "StitchBook",
    am: amount.toFixed(2),
    cu: "INR",
    tn: `Order #${orderNo}`,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildWhatsAppMessage(
  order: OrderDetailData,
  settings: BoutiqueSettings
): string {
  const lines = [
    `*${settings.boutique_name}*`,
    `Order *#${order.order_no}*`,
    `Customer: ${order.customer_name}`,
    `Order Date: ${formatDateDDMMYYYY(order.order_date)}`,
  ];
  if (order.delivery_date) {
    lines.push(`Delivery Date: ${formatDateDDMMYYYY(order.delivery_date)}`);
  }
  lines.push(
    "",
    `Total: ${formatINR(order.total_amount)}`,
    `Paid: ${formatINR(order.paid_amount)}`,
    `Balance Due: ${formatINR(order.balance)}`
  );
  if (settings.upi_id && order.balance > 0) {
    lines.push(`UPI ID: ${settings.upi_id}`);
  }
  if (settings.receipt_footer) {
    lines.push("", settings.receipt_footer);
  }
  return lines.join("\n");
}

export function buildWhatsAppUrl(
  phone: string | null,
  message: string
): string {
  const normalized = phone ? normalizeIndianPhone(phone) : "";
  const waNumber = normalized.length === 10 ? `91${normalized}` : "";
  const encoded = encodeURIComponent(message);
  return waNumber
    ? `https://wa.me/${waNumber}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * Generates a square (800x800) WhatsApp-share PNG receipt image.
 */
export async function generateReceiptImageBlob(
  order: OrderDetailData,
  settings: BoutiqueSettings,
  qrDataUrl: string | null
): Promise<Blob | null> {
  const size = 800;
  const pad = 44;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Cream paper background
  ctx.fillStyle = "#FFFDF8";
  ctx.fillRect(0, 0, size, size);

  // Plum top bar + gold accent line
  ctx.fillStyle = "#7A1F48";
  ctx.fillRect(0, 0, size, 16);
  ctx.fillStyle = "#D4AF37";
  ctx.fillRect(0, 16, size, 4);

  let y = 64;
  ctx.fillStyle = "#7A1F48";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(settings.boutique_name, pad, y);

  ctx.textAlign = "right";
  ctx.fillStyle = "#2A1620";
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText(`#${order.order_no}`, size - pad, y);
  ctx.textAlign = "left";
  y += 26;

  ctx.fillStyle = "#735A64";
  ctx.font = "15px sans-serif";
  if (settings.phone) {
    ctx.fillText(`Ph: ${settings.phone}`, pad, y);
  }
  ctx.textAlign = "right";
  ctx.fillText(`Order: ${formatDateDDMMYYYY(order.order_date)}`, size - pad, y);
  ctx.textAlign = "left";
  y += 24;

  ctx.fillStyle = "#2A1620";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(`Customer: ${order.customer_name}`, pad, y);
  if (order.delivery_date) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#7A1F48";
    ctx.fillText(
      `Delivery: ${formatDateDDMMYYYY(order.delivery_date)}`,
      size - pad,
      y
    );
    ctx.textAlign = "left";
  }
  y += 22;

  // Gold divider
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(size - pad, y);
  ctx.stroke();
  y += 28;

  const lineEntries: Array<{ label: string; amount: number }> = [
    ...order.items.map((item) => ({
      label: item.description
        ? `${getGarmentLabel(item.garment_type)} (${item.description})`
        : getGarmentLabel(item.garment_type),
      amount: item.price,
    })),
    ...order.extras.map((ext) => ({
      label:
        ext.quantity !== 1
          ? `${ext.name} (${ext.quantity} × ${formatINR(ext.unit_price)})`
          : ext.name,
      amount: computeExtraLineTotal(ext.quantity, ext.unit_price),
    })),
  ];

  // Items + extras (cap visible lines to fit square cleanly)
  const maxItems = Math.min(lineEntries.length, 6);
  ctx.font = "17px sans-serif";
  for (let i = 0; i < maxItems; i++) {
    const entry = lineEntries[i];
    ctx.fillStyle = "#2A1620";
    ctx.fillText(entry.label.slice(0, 44), pad, y);
    ctx.textAlign = "right";
    ctx.fillText(formatINR(entry.amount), size - pad, y);
    ctx.textAlign = "left";
    y += 30;
  }
  if (lineEntries.length > maxItems) {
    ctx.fillStyle = "#735A64";
    ctx.font = "italic 14px sans-serif";
    ctx.fillText(`+${lineEntries.length - maxItems} more item(s)`, pad, y);
    y += 24;
  }

  y += 8;
  ctx.strokeStyle = "#E6D5B8";
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(size - pad, y);
  ctx.stroke();
  y += 28;

  // Totals block (left side) + Optional UPI QR (right side)
  const hasQr = Boolean(qrDataUrl && order.balance > 0);
  const totalsRightEdge = hasQr ? size - pad - 180 : size - pad;

  if (order.discount > 0) {
    ctx.fillStyle = "#735A64";
    ctx.font = "16px sans-serif";
    ctx.fillText("Discount", pad, y);
    ctx.textAlign = "right";
    ctx.fillText(`-${formatINR(order.discount)}`, totalsRightEdge, y);
    ctx.textAlign = "left";
    y += 28;
  }

  // Highlighted gold-bordered Total box
  ctx.fillStyle = "#FFF5DF";
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 2;
  ctx.fillRect(pad, y - 22, totalsRightEdge - pad, 38);
  ctx.strokeRect(pad, y - 22, totalsRightEdge - pad, 38);

  ctx.fillStyle = "#2A1620";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("Total", pad + 12, y + 3);
  ctx.textAlign = "right";
  ctx.fillText(formatINR(order.total_amount), totalsRightEdge - 12, y + 3);
  ctx.textAlign = "left";
  y += 40;

  ctx.font = "17px sans-serif";
  ctx.fillStyle = "#15803D";
  ctx.fillText("Paid", pad, y);
  ctx.textAlign = "right";
  ctx.fillText(formatINR(order.paid_amount), totalsRightEdge, y);
  ctx.textAlign = "left";
  y += 30;

  ctx.font = "bold 20px Georgia, serif";
  ctx.fillStyle = order.balance > 0 ? "#7A1F48" : "#15803D";
  ctx.fillText("Balance Due", pad, y);
  ctx.textAlign = "right";
  ctx.fillText(formatINR(order.balance), totalsRightEdge, y);
  ctx.textAlign = "left";

  if (hasQr && qrDataUrl) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = qrDataUrl;
    });
    if (img) {
      const qrSize = 140;
      const qrX = size - pad - qrSize;
      const qrY = size - 210;
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
      ctx.fillStyle = "#735A64";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `Scan to pay ${formatINR(order.balance)}`,
        qrX + qrSize / 2,
        qrY + qrSize + 18
      );
      ctx.textAlign = "left";
    }
  }

  // Footer
  ctx.fillStyle = "#735A64";
  ctx.font = "14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    (settings.receipt_footer || "Thank you for stitching with us!").slice(
      0,
      72
    ),
    size / 2,
    size - 32
  );
  ctx.textAlign = "left";

  return await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((blob) => resolve(blob), "image/png")
  );
}
