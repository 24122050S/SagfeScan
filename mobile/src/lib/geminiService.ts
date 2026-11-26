import { ScanAnalysisResponse, UserProfile } from "../types/safescan";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_REQUEST_TIMEOUT_MS,
  fetchWithTimeoutAndRetry,
  isScanCancelledError,
} from "./networkResilience";
import { extractBeneficialIngredients } from "./offlineDictionary";
import { enrichAnalysisWithNutritionFacts } from "./nutritionAndSpeechService";
import { sanitizeScanAnalysis } from "./responseSanitizer";

export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

const FALLBACK_MODELS = [
  "gemini-flash-latest",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

const sessionScanCache = new Map<string, ScanAnalysisResponse>();
const MAX_SESSION_CACHE = 15;

function buildCacheKey(
  base64Data: string,
  extraFrames: string[],
  profiles: UserProfile[]
): string {
  const head = base64Data.slice(0, 140);
  const tail = base64Data.slice(-140);
  const extraSig = extraFrames
    .map((f) => `${f.length}:${f.slice(0, 48)}`)
    .join("|");
  const profileSig = JSON.stringify(
    profiles.map((p) => ({
      id: p.id,
      c: p.conditions,
      a: p.active_ingredients,
      al: p.allergies,
    }))
  );
  return `${base64Data.length}:${head}:${tail}:${extraSig}:${profileSig}`;
}

function buildSystemInstruction(): string {
  return `Bạn là SafeScan AI — chuyên gia phân tích bảng thành phần thực phẩm, sữa, dược phẩm không kê đơn và mỹ phẩm (chuẩn INCI, mã phụ gia INS/E-number & tiếng Việt).
Nhiệm vụ của bạn:
1. Kiểm tra chất lượng ảnh: Nếu ảnh quá mờ, bị che khuất, quá nghiêng hoặc hoàn toàn không thấy chữ/thành phần hay tên sản phẩm có thể nhận diện, hãy trả về "is_readable": false kèm "unreadable_reason" hướng dẫn người dùng chụp lại gần và rõ nét vùng Bảng thành phần.
2. Nếu đọc được nhãn:
   - Bóc tách tên sản phẩm ("product_name"), nhóm sản phẩm ("product_category") và danh sách các thành phần chính đọc được ("detected_ingredients").
   - Nếu trên ảnh có ô Bảng thông tin dinh dưỡng (Nutrition Facts / Thành phần dinh dưỡng), hãy đọc luôn định lượng quy đổi về 100g hoặc 100ml vào "nutrition_facts" (energy_kcal, sugars_g, sodium_mg, saturated_fat_g, protein_g, is_liquid; nếu nhãn ghi Muối/Salt theo gam thì nhân 393 để đổi ra sodium_mg).
   - Phân biệt chính xác thuật ngữ INCI: "Alcohol Denat." / "SD Alcohol" là cồn khô dễ kích ứng, còn "Cetearyl/Cetyl/Stearyl Alcohol" là cồn béo dưỡng ẩm AN TOÀN.
   - Lưu ý đặc biệt:
     * Trẻ dưới 1 tuổi (<12 tháng): Tuyệt đối báo ĐỎ với Mật ong (Honey - ngộ độc Botulinum), Caffeine, Muối/Nước mắm cao, Nitrit (INS 250).
     * Thiếu men G6PD: Báo ĐỎ với Đậu tằm (Fava beans), Long não (Camphor), Menthol cao, Nitrit.
     * Hen suyễn: Báo ĐỎ với phụ gia Sulfite (INS 220–228 / Metabisulfite).
     * Đạm sữa bò / Lactose: Whey, Casein, Milk Powder, Lactalbumin, Lactose, Phô mai.
     * Thai kỳ: Báo ĐỎ với Retinoids (Retinol/Tretinoin/Adapalene/Retinyl Palmitate), Hydroquinone, Arbutin, Rượu bia; VÀNG với BHA/Caffeine/Oxybenzone.
3. Đánh giá độc lập cho TỪNG hồ sơ trong danh sách ("profile_results"): "RED", "YELLOW", hoặc "GREEN".
4. Ngôn ngữ trả về: Tiếng Việt đời thường, ngắn gọn, dễ hiểu.`;
}

function buildUserPrompt(profiles: UserProfile[]): string {
  return `Phân tích ảnh bao bì/nhãn thành phần sản phẩm này đối chiếu với danh sách hồ sơ người dùng dưới đây:
${JSON.stringify({ profiles }, null, 2)}

Hãy trả về kết quả đúng cấu trúc JSON yêu cầu. Đảm bảo mảng "profile_results" có đủ kết quả cho từng hồ sơ theo đúng thứ tự "id" đã cung cấp.`;
}

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_readable: { type: "BOOLEAN" },
    unreadable_reason: { type: "STRING" },
    product_name: { type: "STRING" },
    product_category: { type: "STRING" },
    detected_ingredients: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    nutrition_facts: {
      type: "OBJECT",
      properties: {
        basis_label: { type: "STRING" },
        energy_kcal: { type: "NUMBER" },
        sugars_g: { type: "NUMBER" },
        sodium_mg: { type: "NUMBER" },
        saturated_fat_g: { type: "NUMBER" },
        protein_g: { type: "NUMBER" },
        is_liquid: { type: "BOOLEAN" },
      },
    },
    profile_results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          profile_id: { type: "STRING" },
          profile_name: { type: "STRING" },
          status: {
            type: "STRING",
            enum: ["RED", "YELLOW", "GREEN"],
          },
          main_reason: { type: "STRING" },
          advice: { type: "STRING" },
          matched_substances: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                severity: {
                  type: "STRING",
                  enum: ["RED", "YELLOW"],
                },
                reason: { type: "STRING" },
              },
              required: ["name", "severity", "reason"],
            },
          },
        },
        required: [
          "profile_id",
          "profile_name",
          "status",
          "main_reason",
          "advice",
          "matched_substances",
        ],
      },
    },
  },
  required: [
    "is_readable",
    "product_name",
    "product_category",
    "detected_ingredients",
    "profile_results",
  ],
};

function finalizeAndCache(
  cacheKey: string,
  sanitized: ScanAnalysisResponse,
  profiles: UserProfile[],
  modelUsed: string,
  startedAt: number,
  stitchedFramesCount = 1
): ScanAnalysisResponse {
  const beneficial = extractBeneficialIngredients(
    sanitized.detected_ingredients.join(" , ")
  );
  const enriched = enrichAnalysisWithNutritionFacts(sanitized, profiles);
  const finalResponse: ScanAnalysisResponse = {
    ...enriched,
    beneficial_ingredients: beneficial,
    mode: "gemini",
    model_used: modelUsed,
    stitched_frames_count:
      stitchedFramesCount > 1 ? stitchedFramesCount : undefined,
    duration_ms: Date.now() - startedAt,
  };

  if (sanitized.is_readable) {
    if (sessionScanCache.size >= MAX_SESSION_CACHE) {
      const oldestKey = sessionScanCache.keys().next().value;
      if (oldestKey) sessionScanCache.delete(oldestKey);
    }
    sessionScanCache.set(cacheKey, finalResponse);
  }
  return finalResponse;
}

export async function analyzeLabelWithGemini({
  apiKey,
  proxyUrl,
  model,
  base64Data,
  extraBase64Images = [],
  mimeType = "image/jpeg",
  profiles,
  signal,
  onStatusUpdate,
}: {
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  base64Data: string;
  extraBase64Images?: string[];
  mimeType?: string;
  profiles: UserProfile[];
  signal?: AbortSignal;
  onStatusUpdate?: (statusText: string) => void;
}): Promise<ScanAnalysisResponse> {
  const startedAt = Date.now();
  const cleanExtras = extraBase64Images.filter(Boolean).slice(0, 3);
  const allFrames = [base64Data, ...cleanExtras];
  const cacheKey = buildCacheKey(base64Data, cleanExtras, profiles);
  const cached = sessionScanCache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      duration_ms: Date.now() - startedAt,
    };
  }

  const stitchInstructionPrefix =
    allFrames.length > 1
      ? `[CHẾ ĐỘ GHÉP NHÃN CONG THÂN CHAI HÌNH TRỤ (${allFrames.length} GÓC CHỤP NỐI TIẾP): Người dùng gửi ${allFrames.length} bức ảnh chụp xoay nối tiếp quanh thân chai tròn/lọ thuốc/lon nước từ trái sang phải. Hãy tự động khâu nối các dòng chữ bị khuất ở rìa ảnh và khử trùng lặp phần chữ chụp chồng lấp ở vùng giao nhau để tái tạo đầy đủ 100% bảng thành phần hoàn chỉnh trước khi đối chiếu!]\n\n`
      : "";

  const cleanKey = apiKey.trim();
  const cleanProxy = (proxyUrl || "").trim().replace(/\/+$/, "");

  // 1. Nếu chưa nhập API Key cá nhân nhưng đã cấu hình Backend Proxy URL -> gọi qua Proxy bảo mật khóa!
  if (!cleanKey && cleanProxy) {
    const endpoint = cleanProxy.endsWith("/api/analyze")
      ? cleanProxy
      : `${cleanProxy}/api/analyze`;

    const res = await fetchWithTimeoutAndRetry({
      url: endpoint,
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + cleanExtras.length * 2500,
      maxRetries: DEFAULT_MAX_RETRIES,
      externalSignal: signal,
      onRetry: (attempt, maxAttempts, reason) => {
        onStatusUpdate?.(
          `${reason} — đang kết nối lại máy chủ (${attempt}/${maxAttempts})...`
        );
      },
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64Data,
          extraBase64Images: cleanExtras,
          mimeType,
          profiles,
          model,
        }),
      },
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        data?.error || `Lỗi kết nối Backend Proxy (HTTP ${res.status}).`
      );
    }

    const sanitized = sanitizeScanAnalysis(data, profiles);
    return finalizeAndCache(
      cacheKey,
      sanitized,
      profiles,
      data?.model_used || "Proxy Server",
      startedAt,
      allFrames.length
    );
  }

  // 2. Gọi trực tiếp Gemini Vision API bằng khóa trên thiết bị
  const preferredModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const candidateModels = [
    preferredModel,
    ...FALLBACK_MODELS.filter((m) => m !== preferredModel),
  ];

  let lastError = "Không thể kết nối tới Gemini API.";

  for (const candidateModel of candidateModels) {
    if (signal?.aborted) {
      throw Object.assign(new Error("Đã hủy quét."), { isCancelled: true });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      candidateModel
    )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    let res: Response;
    try {
      res = await fetchWithTimeoutAndRetry({
        url: endpoint,
        timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + cleanExtras.length * 2500,
        maxRetries: DEFAULT_MAX_RETRIES,
        externalSignal: signal,
        onRetry: (attempt, maxAttempts, reason) => {
          onStatusUpdate?.(
            `${reason} — đang tự thử lại (${attempt}/${maxAttempts})...`
          );
        },
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: buildSystemInstruction() }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${stitchInstructionPrefix}${buildUserPrompt(
                      profiles
                    )}`,
                  },
                  ...allFrames.map((frameData) => ({
                    inlineData: {
                      mimeType,
                      data: frameData,
                    },
                  })),
                ],
              },
            ],
            generationConfig: {
              temperature: 0.15,
              responseMimeType: "application/json",
              responseSchema: GEMINI_RESPONSE_SCHEMA,
            },
          }),
        },
      });
    } catch (err) {
      if (isScanCancelledError(err)) {
        throw err;
      }
      throw err;
    }

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg =
        errJson?.error?.message || `Lỗi HTTP ${res.status} từ Gemini API.`;

      if (res.status === 404) {
        lastError = `Model "${candidateModel}" không khả dụng.`;
        onStatusUpdate?.("Đang chuyển sang mô hình dự phòng...");
        continue;
      }
      if (res.status === 400 && errMsg.toLowerCase().includes("api key")) {
        throw new Error(
          "API Key chưa chính xác. Vui lòng kiểm tra lại khóa lấy từ Google AI Studio trong phần Cài đặt."
        );
      }
      if (res.status === 429) {
        throw new Error(
          "Đã hết lượt gọi miễn phí tạm thời (429) sau khi tự thử lại. Vui lòng chờ khoảng 20 giây rồi quét tiếp."
        );
      }
      throw new Error(errMsg);
    }

    const data = await res.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";

    if (!rawText) {
      throw new Error(
        "AI không đọc được dữ liệu từ ảnh này. Hãy thử chụp lại gần và rõ hơn."
      );
    }

    const sanitized = sanitizeScanAnalysis(rawText, profiles);
    return finalizeAndCache(
      cacheKey,
      sanitized,
      profiles,
      candidateModel,
      startedAt,
      allFrames.length
    );
  }

  throw new Error(lastError);
}
