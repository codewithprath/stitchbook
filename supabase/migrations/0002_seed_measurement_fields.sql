-- Seed default measurement field definitions for StitchBook garment presets:
-- blouse, punjabi, salwar, one_piece, princess_cut

insert into public.measurement_field_defs (garment_type, key, label, sort_order, is_custom, is_active)
values
  -- Blouse
  ('blouse', 'full_length', 'Full Length', 1, false, true),
  ('blouse', 'shoulder', 'Shoulder', 2, false, true),
  ('blouse', 'bust', 'Bust', 3, false, true),
  ('blouse', 'waist', 'Waist', 4, false, true),
  ('blouse', 'sleeve_length', 'Sleeve Length', 5, false, true),
  ('blouse', 'arm_round', 'Arm Round', 6, false, true),
  ('blouse', 'neck_front', 'Neck Front', 7, false, true),
  ('blouse', 'neck_back', 'Neck Back', 8, false, true),
  ('blouse', 'tucks', 'Tucks', 9, false, true),

  -- Princess Cut
  ('princess_cut', 'full_length', 'Full Length', 1, false, true),
  ('princess_cut', 'shoulder', 'Shoulder', 2, false, true),
  ('princess_cut', 'bust', 'Bust', 3, false, true),
  ('princess_cut', 'waist', 'Waist', 4, false, true),
  ('princess_cut', 'sleeve_length', 'Sleeve Length', 5, false, true),
  ('princess_cut', 'arm_round', 'Arm Round', 6, false, true),
  ('princess_cut', 'neck_front', 'Neck Front', 7, false, true),
  ('princess_cut', 'neck_back', 'Neck Back', 8, false, true),
  ('princess_cut', 'tucks', 'Tucks', 9, false, true),

  -- Punjabi
  ('punjabi', 'full_length', 'Full Length', 1, false, true),
  ('punjabi', 'shoulder', 'Shoulder', 2, false, true),
  ('punjabi', 'bust', 'Bust', 3, false, true),
  ('punjabi', 'waist', 'Waist', 4, false, true),
  ('punjabi', 'hip', 'Hip', 5, false, true),
  ('punjabi', 'sleeve_length', 'Sleeve Length', 6, false, true),
  ('punjabi', 'arm_round', 'Arm Round', 7, false, true),
  ('punjabi', 'neck_front', 'Neck Front', 8, false, true),
  ('punjabi', 'neck_back', 'Neck Back', 9, false, true),

  -- Salwar
  ('salwar', 'salwar_length', 'Salwar Length', 1, false, true),
  ('salwar', 'waist', 'Waist', 2, false, true),
  ('salwar', 'hip', 'Hip', 3, false, true),
  ('salwar', 'knee', 'Knee', 4, false, true),

  -- One-Piece
  ('one_piece', 'full_length', 'Full Length', 1, false, true),
  ('one_piece', 'shoulder', 'Shoulder', 2, false, true),
  ('one_piece', 'bust', 'Bust', 3, false, true),
  ('one_piece', 'waist', 'Waist', 4, false, true),
  ('one_piece', 'hip', 'Hip', 5, false, true),
  ('one_piece', 'sleeve_length', 'Sleeve Length', 6, false, true),
  ('one_piece', 'arm_round', 'Arm Round', 7, false, true),
  ('one_piece', 'neck_front', 'Neck Front', 8, false, true),
  ('one_piece', 'neck_back', 'Neck Back', 9, false, true)
on conflict (garment_type, key) do nothing;

