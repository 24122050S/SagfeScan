import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CommunityBarcodeRecord,
  ScanAnalysisResponse,
  UserProfile,
} from "../types/safescan";
import { analyzeIngredientsOffline } from "./offlineDictionary";
import { enrichAnalysisWithNutritionFacts } from "./nutritionAndSpeechService";

const HYBRID_BARCODE_STORAGE_KEY = "@safescan_hybrid_barcode_cache_v1";
const HYBRID_STATS_STORAGE_KEY = "@safescan_hybrid_cache_stats_v1";
const MAX_LOCAL_BARCODES = 300;

export interface HybridCacheStats {
  zeroCostHits: number;
  contributedCount: number;
}

let memoryBarcodeMap: Map<string, CommunityBarcodeRecord> | null = null;

async function ensureLocalMap(): Promise<Map<string, CommunityBarcodeRecord>> {
  if (memoryBarcodeMap) return memoryBarcodeMap;
  memoryBarcodeMap = new Map<string, CommunityBarcodeRecord>();
  try {
    const raw = await AsyncStorage.getItem(HYBRID_BARCODE_STORAGE_KEY);
    if (raw) {
      const list = JSON.parse(raw) as CommunityBarcodeRecord[];
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item?.barcode) {
            memoryBarcodeMap.set(item.barcode, item);
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return memoryBarcodeMap;
}

async function persistLocalMap(
  map: Map<string, CommunityBarcodeRecord>
): Promise<void> {
  const arr = Array.from(map.values())
    .sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""))
    .slice(0, MAX_LOCAL_BARCODES);
  try {
    await AsyncStorage.setItem(HYBRID_BARCODE_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
}

export async function loadHybridCacheStats(): Promise<HybridCacheStats> {
  try {
    const raw = await AsyncStorage.getItem(HYBRID_STATS_STORAGE_KEY);
    if (!raw) return { zeroCostHits: 0, contributedCount: 0 };
    const parsed = JSON.parse(raw) as Partial<HybridCacheStats>;
    return {
      zeroCostHits: Number(parsed.zeroCostHits || 0),
      contributedCount: Number(parsed.contributedCount || 0),
    };
  } catch {
    return { zeroCostHits: 0, contributedCount: 0 };
  }
}

async function incrementStats(
  field: "zeroCostHits" | "contributedCount"
): Promise<void> {
  const cur = await loadHybridCacheStats();
  const next: HybridCacheStats = {
    ...cur,
    [field]: cur[field] + 1,
  };
  try {
    await AsyncStorage.setItem(HYBRID_STATS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

/**
 * Tra cứu Mã Vạch 2 tầng (L1 Bộ nhớ máy -> L2 Kho Cộng đồng trên Server):
 * - Nếu tìm thấy: đối chiếu JSON ngay trên máy bằng `analyzeIngredientsOffline` trong < 0.3 giây,
 *   CHI PHÍ AI = $0!
 */
export async function lookupAndEvaluateHybridBarcode({
  rawBarcode,
  profiles,
  proxyUrl,
  signal,
}: {
  rawBarcode: string;
  profiles: UserProfile[];
  proxyUrl?: string;
  signal?: AbortSignal;
}): Promise<ScanAnalysisResponse | null> {
  const startedAt = Date.now();
  const barcode = rawBarcode.replace(/[^\d]/g, "").trim();
  if (barcode.length < 7) return null;

  const localMap = await ensureLocalMap();
  let matchedRecord: CommunityBarcodeRecord | null =
    localMap.get(barcode) || null;

  // Nếu máy chưa có nhưng có cấu hình máy chủ Cộng đồng -> tải gói JSON siêu nhẹ (~500B) về lưu L1
  const cleanProxy = (proxyUrl || "").trim().replace(/\/+$/, "");
  if (!matchedRecord && cleanProxy) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2600);
    const onExtAbort = () => controller.abort();
    signal?.addEventListener("abort", onExtAbort, { once: true });

    try {
      const endpoint = `${cleanProxy.replace(
        /\/api\/analyze$/,
        ""
      )}/api/barcode-cache?barcode=${encodeURIComponent(barcode)}`;
      const res = await fetch(endpoint, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.found && data?.record?.barcode) {
          const remoteRec = data.record as CommunityBarcodeRecord;
          matchedRecord = remoteRec;
          localMap.set(barcode, remoteRec);
          await persistLocalMap(localMap);
        }
      }
    } catch {
      // Nếu mất mạng hoặc timeout thì bỏ qua mượt mà
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onExtAbort);
    }
  }

  if (!matchedRecord) {
    return null;
  }

  await incrementStats("zeroCostHits");

  // Đối chiếu dữ liệu JSON chuẩn hóa ngay trên máy (< 20ms, Chi phí AI = $0!)
  const evaluated = analyzeIngredientsOffline({
    rawIngredientsText: matchedRecord.ingredients_text,
    productName: matchedRecord.product_name,
    productCategory: matchedRecord.product_category,
    profiles,
  });

  const enriched = enrichAnalysisWithNutritionFacts(
    evaluated,
    profiles,
    matchedRecord.nutrition_facts
  );

  return {
    ...enriched,
    detected_ingredients:
      matchedRecord.detected_ingredients.length > 0
        ? matchedRecord.detected_ingredients
        : enriched.detected_ingredients,
    mode: "community_cache",
    barcode,
    cache_revision: matchedRecord.revision || 1,
    duration_ms: Date.now() - startedAt,
  };
}

/**
 * Đóng góp người đầu tiên (hoặc cập nhật khi hãng "Đổi mẫu bao bì mới"):
 * Chuẩn hóa bảng thành phần gắn với mã vạch và đồng bộ lên cả L1 (máy) & L2 (Server Cộng đồng).
 */
export async function saveToHybridBarcodeCache({
  barcode: rawBarcode,
  analysis,
  proxyUrl,
}: {
  barcode: string;
  analysis: ScanAnalysisResponse;
  proxyUrl?: string;
}): Promise<CommunityBarcodeRecord | null> {
  const barcode = rawBarcode.replace(/[^\d]/g, "").trim();
  if (barcode.length < 7 || !analysis.is_readable) return null;

  const ingredientsList = (analysis.detected_ingredients || [])
    .map((s) => s.trim())
    .filter(Boolean);
  if (ingredientsList.length === 0) return null;

  const localMap = await ensureLocalMap();
  const existing = localMap.get(barcode);

  let savedRecord: CommunityBarcodeRecord = {
    barcode,
    product_name: analysis.product_name || `Sản phẩm mã ${barcode}`,
    product_category:
      analysis.product_category || "Sản phẩm cộng đồng đóng góp",
    detected_ingredients: ingredientsList,
    ingredients_text: ingredientsList.join(", "),
    nutrition_facts: analysis.nutrition_facts,
    revision: existing ? (existing.revision || 1) + 1 : 1,
    updated_at: new Date().toISOString(),
  };

  // Đồng bộ ngầm lên Server Cộng đồng nếu có cấu hình Proxy URL
  const cleanProxy = (proxyUrl || "").trim().replace(/\/+$/, "");
  if (cleanProxy) {
    try {
      const endpoint = `${cleanProxy.replace(
        /\/api\/analyze$/,
        ""
      )}/api/barcode-cache`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(savedRecord),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.record?.barcode) {
          savedRecord = json.record as CommunityBarcodeRecord;
        }
      }
    } catch {
      // Vẫn lưu an toàn trên thiết bị L1 kể cả khi đang Offline
    }
  }

  localMap.set(barcode, savedRecord);
  await persistLocalMap(localMap);
  await incrementStats("contributedCount");

  return savedRecord;
}

/**
 * Chỉ dùng cho kiểm thử tự động trong môi trường Node (reset bộ nhớ đệm trong RAM).
 */
export function resetHybridCacheMemoryForTests(): void {
  memoryBarcodeMap = new Map<string, CommunityBarcodeRecord>();
}
