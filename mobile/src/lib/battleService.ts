import {
  BattleComparisonResult,
  BattleSideSummary,
  BattleSlotInput,
  BattleWinner,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "../types/safescan";
import { analyzeLabelWithGemini, DEFAULT_GEMINI_MODEL } from "./geminiService";
import { analyzeIngredientsTextSmart } from "./barcodeService";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_REQUEST_TIMEOUT_MS,
  fetchWithTimeoutAndRetry,
  isScanCancelledError,
} from "./networkResilience";
import { extractBeneficialIngredients } from "./offlineDictionary";
import { extractJsonObject, sanitizeScanAnalysis } from "./responseSanitizer";

export interface PresetBattlePair {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  slotA: BattleSlotInput;
  slotB: BattleSlotInput;
}

export const PRESET_BATTLE_PAIRS: PresetBattlePair[] = [
  {
    id: "battle-sunscreen-pregnancy",
    title: "Đấu 2 Kem Chống Nắng (Cho Mẹ bầu & Da nhạy cảm)",
    subtitle: "KCN Hóa học Cồn khô vs KCN Vật lý Kẽm Oxit B5",
    emoji: "☀️",
    slotA: {
      id: "preset-kcn-a",
      sourceType: "text",
      labelHint: "KCN Hóa Học Kiềm Dầu SPF50",
      productCategory: "Kem chống nắng",
      ingredientsText:
        "Water, Alcohol Denat., Oxybenzone, Octinoxate, Salicylic Acid, Parfum (Fragrance), Methylparaben, Limonene.",
    },
    slotB: {
      id: "preset-kcn-b",
      sourceType: "text",
      labelHint: "KCN Vật Lý Thuần Chay B5 Rau Má",
      productCategory: "Kem chống nắng vật lý",
      ingredientsText:
        "Water, Zinc Oxide, Titanium Dioxide, Glycerin, Panthenol (Vitamin B5), Centella Asiatica Extract, Ceramide NP, Squalane, Cetearyl Alcohol.",
    },
  },
  {
    id: "battle-milk-kids",
    title: "Đấu 2 Hộp Sữa (Cho Bé dị ứng đạm sữa bò)",
    subtitle: "Sữa tươi bò có đường vs Sữa Yến Mạch Canxi hữu cơ",
    emoji: "🥛",
    slotA: {
      id: "preset-milk-a",
      sourceType: "text",
      labelHint: "Sữa Dinh Dưỡng Bơ Sữa Phô Mai",
      productCategory: "Sữa đóng hộp",
      ingredientsText:
        "Sữa bò tươi (92%), Sữa bột nguyên kem (Milk Powder), Đạm Whey cô đặc, Đường kính, Hương vani tổng hợp.",
    },
    slotB: {
      id: "preset-milk-b",
      sourceType: "text",
      labelHint: "Sữa Yến Mạch Hữu Cơ Không Đường",
      productCategory: "Sữa hạt thực vật",
      ingredientsText:
        "Nước tinh khiết, Sữa yến mạch hữu cơ (Oat Milk 14%), Dầu hướng dương, Canxi tự nhiên từ tảo biển, Chất xơ hòa tan Inulin, Vitamin D3, Vitamin B12.",
    },
  },
  {
    id: "battle-serum-acne",
    title: "Đấu 2 Serum Mụn (Khi tối đang bôi Tretinoin)",
    subtitle: "Serum Peel AHA/Retinol mạnh vs Serum Azelaic B5 dịu nhẹ",
    emoji: "🧪",
    slotA: {
      id: "preset-serum-a",
      sourceType: "text",
      labelHint: "Serum Tái Tạo Cấp Tốc Retinol + BHA",
      productCategory: "Serum đặc trị",
      ingredientsText:
        "Aqua, Alcohol Denat., Glycolic Acid (10%), Salicylic Acid (2%), Retinol (0.5%), Parfum.",
    },
    slotB: {
      id: "preset-serum-b",
      sourceType: "text",
      labelHint: "Tinh Chất Giảm Mụn Mờ Thâm Azelaic 10% + B5",
      productCategory: "Dược mỹ phẩm phục hồi",
      ingredientsText:
        "Aqua, Azelaic Acid (10%), Niacinamide (4%), Panthenol (Vitamin B5), Sodium Hyaluronate, Madecassoside, Glycerin.",
    },
  },
];

/**
 * Chấm điểm An Toàn Y Khoa (0 - 100) nhất quán và công bằng cho từng sản phẩm
 * dựa trên kết quả đối chiếu với toàn bộ hồ sơ đã chọn.
 */
export function buildSideSummary(
  analysis: ScanAnalysisResponse,
  thumbnailUri?: string
): BattleSideSummary {
  const results = analysis.profile_results || [];
  let redCount = 0;
  let yellowCount = 0;
  let hasRedProfile = false;
  let hasYellowProfile = false;

  for (const r of results) {
    if (r.status === "RED") hasRedProfile = true;
    if (r.status === "YELLOW") hasYellowProfile = true;

    for (const sub of r.matched_substances || []) {
      if (sub.severity === "RED") redCount++;
      else yellowCount++;
    }
    if (r.status === "RED" && redCount === 0) redCount = 1;
    if (r.status === "YELLOW" && yellowCount === 0 && redCount === 0) {
      yellowCount = 1;
    }
  }

  const overallStatus: ScanStatus = hasRedProfile
    ? "RED"
    : hasYellowProfile
    ? "YELLOW"
    : "GREEN";

  const beneficialCount = (analysis.beneficial_ingredients || []).length;

  let score = 90 + Math.min(10, beneficialCount * 2);

  if (overallStatus === "RED") {
    // Mọi sản phẩm dính cảnh báo ĐỎ không bao giờ vượt quá 38 điểm an toàn
    score = Math.max(8, 42 - redCount * 12 - yellowCount * 4 + beneficialCount);
    score = Math.min(38, score);
  } else if (overallStatus === "YELLOW") {
    // Sản phẩm VÀNG nằm trong dải 52 - 78 điểm
    score = Math.max(50, 76 - yellowCount * 9 + Math.min(4, beneficialCount));
    score = Math.min(78, score);
  } else {
    // Sản phẩm XANH nằm trong dải 88 - 100 điểm
    score = Math.min(100, Math.max(88, score));
  }

  return {
    analysis,
    thumbnailUri,
    overallStatus,
    safetyScore: Math.round(score),
    redCount,
    yellowCount,
    beneficialCount,
  };
}

/**
 * Phân xử thắng bại theo nguyên tắc An Toàn Y Tế (Safety-First Arbiter):
 * - Nếu CẢ 2 đều ĐỎ -> bắt buộc trả "BOTH_UNSAFE" (không khuyên mua món độc hại!)
 * - Nếu 1 bên cấp an toàn tốt hơn hẳn hoặc chênh >= 5 điểm -> chọn bên thắng rõ ràng
 * - Nếu cả 2 tương đương (< 5 điểm) -> "TIE"
 */
export function arbitrateBattle(
  sideA: BattleSideSummary,
  sideB: BattleSideSummary,
  durationMs = 0,
  aiCustomVerdict?: string
): BattleComparisonResult {
  const nameA = sideA.analysis.product_name || "Sản phẩm A";
  const nameB = sideB.analysis.product_name || "Sản phẩm B";

  // Trường hợp 1: Cả 2 sản phẩm đều vi phạm ĐỎ
  if (sideA.overallStatus === "RED" && sideB.overallStatus === "RED") {
    const lessBad =
      sideA.redCount < sideB.redCount
        ? `(${nameA} ít chất vi phạm hơn một chút với ${sideA.redCount} lỗi so với ${sideB.redCount} lỗi của ${nameB})`
        : sideB.redCount < sideA.redCount
        ? `(${nameB} ít chất vi phạm hơn một chút với ${sideB.redCount} lỗi so với ${sideA.redCount} lỗi của ${nameA})`
        : `(Cả hai cùng vướng các thành phần chống chỉ định trực tiếp)`;

    return {
      winner: "BOTH_UNSAFE",
      headline: "Cả 2 Đều ĐỎ — Không Nên Chọn Món Nào!",
      verdictReason:
        aiCustomVerdict ||
        `Cả "${nameA}" và "${nameB}" đều chứa thành phần xung đột mức ĐỎ với hồ sơ của bạn ${lessBad}.`,
      recommendation:
        "Hãy đặt cả 2 sản phẩm này xuống và quét thử món thứ 3 khác trên kệ để đảm bảo an toàn tuyệt đối.",
      sideA,
      sideB,
      durationMs,
    };
  }

  const rankValue = (s: ScanStatus) =>
    s === "GREEN" ? 3 : s === "YELLOW" ? 2 : 1;
  const rankA = rankValue(sideA.overallStatus);
  const rankB = rankValue(sideB.overallStatus);
  const scoreDiff = sideA.safetyScore - sideB.safetyScore;

  let winner: BattleWinner = "TIE";
  if (rankA > rankB) {
    winner = "A";
  } else if (rankB > rankA) {
    winner = "B";
  } else if (Math.abs(scoreDiff) >= 5) {
    winner = scoreDiff > 0 ? "A" : "B";
  }

  if (winner === "A") {
    const statusDesc =
      sideA.overallStatus === "GREEN"
        ? "đạt chuẩn XANH an toàn"
        : "chỉ ở mức lưu ý nhẹ VÀNG";
    const loserDesc =
      sideB.overallStatus === "RED"
        ? `trong khi "${nameB}" dính ${sideB.redCount} cảnh báo ĐỎ nguy hiểm`
        : `ít rủi ro kích ứng hơn "${nameB}" (${sideA.safetyScore}đ vs ${sideB.safetyScore}đ)`;

    return {
      winner: "A",
      headline: `Khuyên Chọn Món A: ${nameA}`,
      verdictReason:
        aiCustomVerdict || `"${nameA}" ${statusDesc}, ${loserDesc}.`,
      recommendation:
        sideA.overallStatus === "GREEN"
          ? `Bạn có thể yên tâm chọn mua "${nameA}" thay vì "${nameB}".`
          : `"${nameA}" là lựa chọn an toàn hơn hẳn trên bàn cân, nhưng vẫn nên thử vùng nhỏ hoặc dùng giãn cách theo lưu ý VÀNG.`,
      sideA,
      sideB,
      durationMs,
    };
  }

  if (winner === "B") {
    const statusDesc =
      sideB.overallStatus === "GREEN"
        ? "đạt chuẩn XANH an toàn"
        : "chỉ ở mức lưu ý nhẹ VÀNG";
    const loserDesc =
      sideA.overallStatus === "RED"
        ? `trong khi "${nameA}" dính ${sideA.redCount} cảnh báo ĐỎ nguy hiểm`
        : `ít rủi ro kích ứng hơn "${nameA}" (${sideB.safetyScore}đ vs ${sideA.safetyScore}đ)`;

    return {
      winner: "B",
      headline: `Khuyên Chọn Món B: ${nameB}`,
      verdictReason:
        aiCustomVerdict || `"${nameB}" ${statusDesc}, ${loserDesc}.`,
      recommendation:
        sideB.overallStatus === "GREEN"
          ? `Bạn có thể yên tâm chọn mua "${nameB}" thay vì "${nameA}".`
          : `"${nameB}" là lựa chọn an toàn hơn hẳn trên bàn cân, nhưng vẫn nên dùng thận trọng theo lưu ý VÀNG.`,
      sideA,
      sideB,
      durationMs,
    };
  }

  // Trường hợp Hòa ("TIE"): Cả 2 cùng XANH hoặc cùng VÀNG sát điểm
  const tieTip =
    sideA.beneficialCount > sideB.beneficialCount
      ? `"${nameA}" nhỉnh hơn nhẹ nhờ có thêm ${sideA.beneficialCount} hoạt chất dưỡng lành tính.`
      : sideB.beneficialCount > sideA.beneficialCount
      ? `"${nameB}" nhỉnh hơn nhẹ nhờ có thêm ${sideB.beneficialCount} hoạt chất dưỡng lành tính.`
      : "Bạn có thể chọn bất kỳ món nào hợp giá tiền và sở thích hơn.";

  return {
    winner: "TIE",
    headline:
      sideA.overallStatus === "GREEN"
        ? "Ngang Sức — Cả 2 Đều XANH An Toàn!"
        : "Ngang Sức — Cả 2 Cùng Cần Lưu Ý Nhẹ",
    verdictReason:
      aiCustomVerdict ||
      `Cả "${nameA}" (${sideA.safetyScore}đ) và "${nameB}" (${sideB.safetyScore}đ) có mức độ tương thích tương đương với hồ sơ của bạn.`,
    recommendation: tieTip,
    sideA,
    sideB,
    durationMs,
  };
}

/**
 * Khi cả 2 ô đều là Ảnh chụp mới và có Gemini API Key trực tiếp:
 * Gửi CẢ 2 ẢNH trong 1 lượt gọi Gemini Flash duy nhất để đối chiếu song song siêu nhanh (~3s)!
 */
async function compareTwoImagesMultimodal({
  apiKey,
  model,
  slotA,
  slotB,
  profiles,
  signal,
  onStatusUpdate,
}: {
  apiKey: string;
  model?: string;
  slotA: BattleSlotInput;
  slotB: BattleSlotInput;
  profiles: UserProfile[];
  signal?: AbortSignal;
  onStatusUpdate?: (msg: string) => void;
}): Promise<{
  analysisA: ScanAnalysisResponse;
  analysisB: ScanAnalysisResponse;
  verdictSummary?: string;
}> {
  const targetModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    targetModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetchWithTimeoutAndRetry({
    url: endpoint,
    timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + 3000,
    maxRetries: DEFAULT_MAX_RETRIES,
    externalSignal: signal,
    onRetry: (attempt, max, reason) => {
      onStatusUpdate?.(
        `${reason} — đang đối chiếu lại 2 nhãn (${attempt}/${max})...`
      );
    },
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Bạn là SafeScan AI ở chế độ "Đặt lên bàn cân" (Side-by-Side Battle).
Người dùng gửi 2 ảnh bao bì theo thứ tự: ẢNH 1 là SẢN PHẨM A, ẢNH 2 là SẢN PHẨM B.
Hãy đọc kỹ bảng thành phần từng sản phẩm (phân biệt cồn béo dưỡng ẩm Cetearyl/Cetyl Alcohol với cồn khô Alcohol Denat; lưu ý thai kỳ, G6PD, trẻ <1 tuổi kỵ mật ong, đạm sữa bò, hạt, hải sản, xung đột hoạt chất skincare) đối chiếu với hồ sơ sau:
${JSON.stringify({ profiles }, null, 2)}

Trả về đúng 1 JSON object gồm:
{
  "product_a": { "is_readable": boolean, "unreadable_reason": string, "product_name": string, "product_category": string, "detected_ingredients": string[], "profile_results": [{ "profile_id": string, "profile_name": string, "status": "RED"|"YELLOW"|"GREEN", "main_reason": string, "advice": string, "matched_substances": [{"name": string, "severity": "RED"|"YELLOW", "reason": string}] }] },
  "product_b": { ...cùng cấu trúc như product_a... },
  "verdict_summary": "1-2 câu tiếng Việt đời thường so sánh trực tiếp vì sao món nào an toàn hơn (hoặc cả 2 cùng nguy hiểm/cùng an toàn)."
}`,
              },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: slotA.base64Data || "",
                },
              },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: slotB.base64Data || "",
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.15,
          responseMimeType: "application/json",
        },
      }),
    },
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    throw new Error(
      errJson?.error?.message ||
        `Không thể phân tích song song 2 ảnh (HTTP ${res.status}).`
    );
  }

  const data = await res.json();
  const rawText =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || "")
      .join("") || "";

  const parsed = extractJsonObject(rawText);
  const cleanA = sanitizeScanAnalysis(parsed.product_a || {}, profiles);
  const cleanB = sanitizeScanAnalysis(parsed.product_b || {}, profiles);

  return {
    analysisA: {
      ...cleanA,
      beneficial_ingredients: extractBeneficialIngredients(
        cleanA.detected_ingredients.join(" , ")
      ),
      mode: "gemini",
      model_used: targetModel,
    },
    analysisB: {
      ...cleanB,
      beneficial_ingredients: extractBeneficialIngredients(
        cleanB.detected_ingredients.join(" , ")
      ),
      mode: "gemini",
      model_used: targetModel,
    },
    verdictSummary:
      typeof parsed.verdict_summary === "string"
        ? parsed.verdict_summary.trim()
        : undefined,
  };
}

async function resolveSingleSlotAnalysis({
  slot,
  slotTitleFallback,
  profiles,
  apiKey,
  proxyUrl,
  model,
  signal,
  onStatusUpdate,
}: {
  slot: BattleSlotInput;
  slotTitleFallback: string;
  profiles: UserProfile[];
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  signal?: AbortSignal;
  onStatusUpdate?: (msg: string) => void;
}): Promise<ScanAnalysisResponse> {
  if (slot.precomputedAnalysis) {
    return slot.precomputedAnalysis;
  }

  if (slot.sourceType === "camera" && slot.base64Data) {
    return analyzeLabelWithGemini({
      apiKey,
      proxyUrl,
      model,
      base64Data: slot.base64Data,
      mimeType: "image/jpeg",
      profiles,
      signal,
      onStatusUpdate,
    });
  }

  return analyzeIngredientsTextSmart({
    ingredientsText: slot.ingredientsText || "",
    productName: slot.labelHint || slotTitleFallback,
    productCategory: slot.productCategory || "Đặt lên bàn cân",
    profiles,
    apiKey,
    model,
    preferOffline: !apiKey.trim(),
    signal,
  });
}

/**
 * Thực thi chế độ "Đặt Lên Bàn Cân" (Side-by-Side Battle) hỗ trợ mọi nguồn đầu vào:
 * 2 ảnh chụp liên tiếp, 1 món vừa quét + 1 ảnh chụp mới, hoặc 2 món từ Kho SP / Dán chữ Offline!
 */
export async function runSideBySideBattle({
  slotA,
  slotB,
  profiles,
  apiKey,
  proxyUrl,
  model,
  signal,
  onStatusUpdate,
}: {
  slotA: BattleSlotInput;
  slotB: BattleSlotInput;
  profiles: UserProfile[];
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  signal?: AbortSignal;
  onStatusUpdate?: (msg: string) => void;
}): Promise<BattleComparisonResult> {
  const t0 = Date.now();

  let analysisA: ScanAnalysisResponse;
  let analysisB: ScanAnalysisResponse;
  let aiVerdict: string | undefined;

  const bothNewCameraImages =
    slotA.sourceType === "camera" &&
    Boolean(slotA.base64Data) &&
    !slotA.precomputedAnalysis &&
    slotB.sourceType === "camera" &&
    Boolean(slotB.base64Data) &&
    !slotB.precomputedAnalysis;

  try {
    if (bothNewCameraImages && apiKey.trim()) {
      onStatusUpdate?.("AI đang đặt 2 bao bì lên bàn cân đối chiếu song song...");
      const multi = await compareTwoImagesMultimodal({
        apiKey,
        model,
        slotA,
        slotB,
        profiles,
        signal,
        onStatusUpdate,
      });
      analysisA = multi.analysisA;
      analysisB = multi.analysisB;
      aiVerdict = multi.verdictSummary;
    } else {
      onStatusUpdate?.("Đang phân tích song song Sản phẩm A & Sản phẩm B...");
      const [resA, resB] = await Promise.all([
        resolveSingleSlotAnalysis({
          slot: slotA,
          slotTitleFallback: "Sản phẩm A",
          profiles,
          apiKey,
          proxyUrl,
          model,
          signal,
          onStatusUpdate,
        }),
        resolveSingleSlotAnalysis({
          slot: slotB,
          slotTitleFallback: "Sản phẩm B",
          profiles,
          apiKey,
          proxyUrl,
          model,
          signal,
          onStatusUpdate,
        }),
      ]);
      analysisA = resA;
      analysisB = resB;
    }
  } catch (err) {
    if (isScanCancelledError(err)) throw err;
    throw err;
  }

  if (!analysisA.is_readable) {
    throw new Error(
      `Ảnh của Sản phẩm A chưa đọc rõ chữ: ${
        analysisA.unreadable_reason || "Vui lòng chụp lại nhãn Sản phẩm A rõ nét hơn."
      }`
    );
  }
  if (!analysisB.is_readable) {
    throw new Error(
      `Ảnh của Sản phẩm B chưa đọc rõ chữ: ${
        analysisB.unreadable_reason || "Vui lòng chụp lại nhãn Sản phẩm B rõ nét hơn."
      }`
    );
  }

  const summaryA = buildSideSummary(analysisA, slotA.previewUri);
  const summaryB = buildSideSummary(analysisB, slotB.previewUri);

  return arbitrateBattle(summaryA, summaryB, Date.now() - t0, aiVerdict);
}
