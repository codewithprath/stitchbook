import { extractedSlipSchema } from "@/features/scan-slip/schemas";
import type { ExtractedSlipData } from "@/features/scan-slip/types";

const EXTRACTION_PROMPT = `You are reading an Indian tailoring boutique's handwritten paper order slip.
Extract all visible information into strict JSON matching this exact structure (no markdown fences, JSON only):

{
  "readable": true,
  "unreadableReason": null,
  "customerName": { "value": "string or null", "confidence": "high|medium|low" },
  "phone": { "value": "10-digit Indian phone string or null", "confidence": "high|medium|low" },
  "orderNumber": { "value": "slip order number string or null", "confidence": "high|medium|low" },
  "orderDate": { "value": "YYYY-MM-DD or null", "confidence": "high|medium|low" },
  "deliveryDate": { "value": "YYYY-MM-DD or null", "confidence": "high|medium|low" },
  "paidDate": { "value": "YYYY-MM-DD or null", "confidence": "high|medium|low" },
  "garmentType": { "value": "blouse|princess_cut|punjabi|salwar|one_piece", "confidence": "high|medium|low" },
  "measurements": [
    {
      "fieldKey": "full_length|shoulder|bust|waist|hip|sleeve_length|arm_round|neck_front|neck_back|tucks|salwar_length|knee",
      "label": "Human label",
      "values": [16.5, 13],
      "confidence": "high|medium|low"
    }
  ],
  "items": [
    {
      "garmentType": "blouse|princess_cut|punjabi|salwar|one_piece",
      "description": "e.g. Red silk blouse",
      "designNote": "e.g. U neck front & back",
      "price": 650,
      "confidence": "high|medium|low"
    }
  ],
  "total": { "value": 650, "confidence": "high|medium|low" },
  "advance": { "value": 200, "confidence": "high|medium|low" },
  "paymentMode": { "value": "cash|upi|bank|null", "confidence": "high|medium|low" },
  "notes": { "value": "any other free-text notes or null", "confidence": "high|medium|low" }
}

Rules:
- If the image is too blurry, dark, or has no readable slip text, set "readable": false and explain in "unreadableReason".
- Measurements often have multiple numbers separated by "/" (like "16.5 / 13" or "3 / 6 / 10.5"): put all numbers in the "values" array in order.
- Convert dates like DD/MM/YY or DD/MM/YYYY to YYYY-MM-DD.
- Return confidence "low" whenever handwriting is unclear or guessed.`;

function parseJsonResponse(rawText: string): ExtractedSlipData {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  return extractedSlipSchema.parse(parsed);
}

async function extractWithGemini(
  base64Data: string,
  mimeType: string,
  apiKey: string,
  model: string
): Promise<ExtractedSlipData> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: EXTRACTION_PROMPT },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Vision API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("No text returned by the vision model.");
  }
  return parseJsonResponse(text);
}

async function extractWithOpenAI(
  base64Data: string,
  mimeType: string,
  apiKey: string,
  model: string
): Promise<ExtractedSlipData> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Data}` },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Vision API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("No text returned by the vision model.");
  }
  return parseJsonResponse(text);
}

export async function extractSlipFromImage(
  base64Data: string,
  mimeType: string
): Promise<ExtractedSlipData> {
  const provider = (process.env.VISION_AI_PROVIDER || "gemini").toLowerCase();
  const apiKey =
    process.env.VISION_AI_API_KEY || process.env.GEMINI_API_KEY || "";

  if (!apiKey) {
    throw new Error(
      "Vision AI API key is not configured. Set VISION_AI_API_KEY (or GEMINI_API_KEY) in .env.local."
    );
  }

  if (provider === "openai") {
    const model = process.env.VISION_AI_MODEL || "gpt-4o-mini";
    return extractWithOpenAI(base64Data, mimeType, apiKey, model);
  }

  const model = process.env.VISION_AI_MODEL || "gemini-2.5-flash";
  return extractWithGemini(base64Data, mimeType, apiKey, model);
}

