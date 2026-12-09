export type PhotoLabel =
  | "fabric_swatch"
  | "reference_design"
  | "finished_piece"
  | "sketch";

export const PHOTO_LABEL_OPTIONS: Array<{ value: PhotoLabel; label: string }> = [
  { value: "fabric_swatch", label: "Fabric Swatch" },
  { value: "reference_design", label: "Reference Design" },
  { value: "finished_piece", label: "Finished Piece" },
];

export function getPhotoLabelText(label: string): string {
  switch (label) {
    case "fabric_swatch":
      return "Fabric Swatch";
    case "reference_design":
      return "Reference Design";
    case "finished_piece":
      return "Finished Piece";
    case "sketch":
      return "Design Sketch";
    default:
      return label;
  }
}

export type OrderItemPhotoRow = {
  id: string;
  order_item_id: string;
  url: string;
  storage_path: string;
  label: string;
  created_at: string;
};

export type GalleryPhotoItem = {
  id: string;
  url: string;
  created_at: string;
  garment_type: string;
  description: string | null;
  order_id: string;
  order_no: number;
  customer_name: string;
};

