import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

export interface ServerBarcodeRecord {
  barcode: string;
  product_name: string;
  product_category: string;
  detected_ingredients: string[];
  ingredients_text: string;
  nutrition_facts?: Record<string, unknown>;
  revision: number;
  updated_at: string;
  scan_hits: number;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "community-barcode-db.json");

let memoryStore: Map<string, ServerBarcodeRecord> | null = null;

function ensureStoreLoaded(): Map<string, ServerBarcodeRecord> {
  if (memoryStore) return memoryStore;
  memoryStore = new Map<string, ServerBarcodeRecord>();
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, ServerBarcodeRecord>;
      for (const [k, v] of Object.entries(parsed || {})) {
        if (v && v.barcode) {
          memoryStore.set(k, v);
        }
      }
    }
  } catch {
    // Khởi tạo mới nếu chưa có file
  }
  return memoryStore;
}

function persistStore(store: Map<string, ServerBarcodeRecord>): void {
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    const obj: Record<string, ServerBarcodeRecord> = {};
    for (const [k, v] of store.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(obj, null, 2), "utf-8");
  } catch {
    // Môi trường serverless read-only vẫn giữ được trong memoryStore của warm instance
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const store = ensureStoreLoaded();
  const rawBarcode = req.nextUrl.searchParams.get("barcode") || "";
  const barcode = rawBarcode.replace(/[^\d]/g, "").trim();

  if (!barcode) {
    return NextResponse.json(
      {
        totalCachedProducts: store.size,
      },
      { headers: CORS_HEADERS }
    );
  }

  const record = store.get(barcode);
  if (!record) {
    return NextResponse.json(
      { found: false, barcode },
      { headers: CORS_HEADERS }
    );
  }

  record.scan_hits = (record.scan_hits || 0) + 1;
  persistStore(store);

  return NextResponse.json(
    {
      found: true,
      record,
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanBarcode = String(body?.barcode || "")
      .replace(/[^\d]/g, "")
      .trim();

    if (cleanBarcode.length < 7 || cleanBarcode.length > 14) {
      return NextResponse.json(
        { error: "Mã vạch không hợp lệ (cần 7–14 chữ số)." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const rawIngredients: string[] = Array.isArray(body?.detected_ingredients)
      ? body.detected_ingredients
          .map((x: unknown) => String(x ?? "").trim())
          .filter(Boolean)
          .slice(0, 45)
      : [];

    const ingredientsText =
      String(body?.ingredients_text || "").trim() ||
      rawIngredients.join(", ");

    if (ingredientsText.length < 3) {
      return NextResponse.json(
        { error: "Bảng thành phần trống, không thể lưu vào kho cộng đồng." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const store = ensureStoreLoaded();
    const existing = store.get(cleanBarcode);

    const updatedRecord: ServerBarcodeRecord = {
      barcode: cleanBarcode,
      product_name:
        String(body?.product_name || "").trim().slice(0, 160) ||
        existing?.product_name ||
        `Sản phẩm mã ${cleanBarcode}`,
      product_category:
        String(body?.product_category || "").trim().slice(0, 80) ||
        existing?.product_category ||
        "Sản phẩm cộng đồng đóng góp",
      detected_ingredients:
        rawIngredients.length > 0
          ? rawIngredients
          : ingredientsText.split(/[,;|]+/).map((s) => s.trim()).filter(Boolean),
      ingredients_text: ingredientsText.slice(0, 2500),
      nutrition_facts:
        body?.nutrition_facts && typeof body.nutrition_facts === "object"
          ? (body.nutrition_facts as Record<string, unknown>)
          : existing?.nutrition_facts,
      revision: existing ? existing.revision + 1 : 1,
      updated_at: new Date().toISOString(),
      scan_hits: existing ? existing.scan_hits : 1,
    };

    store.set(cleanBarcode, updatedRecord);
    persistStore(store);

    return NextResponse.json(
      {
        saved: true,
        record: updatedRecord,
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Không thể lưu dữ liệu mã vạch cộng đồng." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
