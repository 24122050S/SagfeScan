import {
  MatchedSubstance,
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "../types/safescan";
import { sanitizeNutritionFacts } from "./nutritionAndSpeechService";

/**
 * Bóc tách JSON an toàn ngay cả khi AI vô tình bọc trong ```json ... ```
 * hoặc chèn thêm chữ giải thích bên ngoài khối JSON.
 */
export function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = (rawText || "").trim();
  if (!trimmed) {
    throw new Error("Phản hồi từ AI trống.");
  }

  // Bóc bỏ markdown code fence nếu có
  const fenceRemoved = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const direct = JSON.parse(fenceRemoved);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Thử dò cặp ngoặc nhọn ngoài cùng { ... }
    const firstBrace = fenceRemoved.indexOf("{");
    const lastBrace = fenceRemoved.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = fenceRemoved.slice(firstBrace, lastBrace + 1);
      try {
        const extracted = JSON.parse(candidate);
        if (
          extracted &&
          typeof extracted === "object" &&
          !Array.isArray(extracted)
        ) {
          return extracted as Record<string, unknown>;
        }
      } catch {
        // rơi xuống lỗi bên dưới
      }
    }
  }

  throw new Error(
    "Dữ liệu phản hồi từ AI không đúng định dạng chuẩn. Vui lòng thử chụp lại rõ nét hơn."
  );
}

function normalizeStatus(raw: unknown): ScanStatus {
  const val = String(raw || "")
    .trim()
    .toUpperCase();
  if (val === "RED" || val === "DANGER" || val === "UNSAFE" || val === "ĐỎ") {
    return "RED";
  }
  if (
    val === "YELLOW" ||
    val === "WARNING" ||
    val === "CAUTION" ||
    val === "VÀNG"
  ) {
    return "YELLOW";
  }
  if (val === "GREEN" || val === "SAFE" || val === "OK" || val === "XANH") {
    return "GREEN";
  }
  return "YELLOW";
}

function normalizeSeverity(raw: unknown): "RED" | "YELLOW" {
  const val = String(raw || "")
    .trim()
    .toUpperCase();
  return val === "RED" || val === "DANGER" || val === "HIGH" ? "RED" : "YELLOW";
}

function sanitizeMatchedSubstances(rawList: unknown): MatchedSubstance[] {
  if (!Array.isArray(rawList)) return [];
  const clean: MatchedSubstance[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name ?? obj.substance ?? "").trim();
    const reason = String(obj.reason ?? obj.explanation ?? "").trim();
    if (!name) continue;

    clean.push({
      name: name.slice(0, 140),
      severity: normalizeSeverity(obj.severity ?? obj.status ?? obj.level),
      reason:
        reason.slice(0, 400) ||
        "Thành phần này cần lưu ý đối chiếu với hồ sơ sức khỏe của bạn.",
    });
  }

  return clean.slice(0, 20);
}

/**
 * Kiểm duyệt và chuẩn hóa toàn bộ cấu trúc ScanAnalysisResponse:
 * - Không bao giờ để undefined/null làm sập UI (.map, .length)
 * - Quy tắc An Toàn Y Tế (Safety-First): Nếu trong matched_substances có chất mức RED,
 *   tự động nâng trạng thái tổng của hồ sơ đó lên RED (không cho phép hiển thị nhầm GREEN/YELLOW).
 * - Đảm bảo đầy đủ kết quả cho tất cả hồ sơ đã yêu cầu quét.
 */
export function sanitizeScanAnalysis(
  rawInput: unknown,
  requestedProfiles: UserProfile[]
): ScanAnalysisResponse {
  const obj =
    typeof rawInput === "string"
      ? extractJsonObject(rawInput)
      : rawInput && typeof rawInput === "object"
      ? (rawInput as Record<string, unknown>)
      : {};

  const isReadableRaw = obj.is_readable;
  const is_readable =
    typeof isReadableRaw === "boolean" ? isReadableRaw : true;

  if (!is_readable) {
    return {
      is_readable: false,
      unreadable_reason:
        String(obj.unreadable_reason || "").trim() ||
        "Ảnh chụp hiện hơi mờ, bị nghiêng hoặc không thấy rõ mục Thành phần (Ingredients). Vui lòng giữ chắc tay cách nhãn 10–15cm và chụp lại.",
      product_name: "",
      product_category: "",
      detected_ingredients: [],
      profile_results: [],
    };
  }

  const product_name =
    String(obj.product_name || "").trim().slice(0, 160) ||
    "Sản phẩm từ ảnh chụp bao bì";
  const product_category =
    String(obj.product_category || obj.category || "").trim().slice(0, 80) ||
    "Sản phẩm tiêu dùng";

  const rawIngredients = Array.isArray(obj.detected_ingredients)
    ? obj.detected_ingredients
    : [];
  const seenIng = new Set<string>();
  const detected_ingredients: string[] = [];
  for (const item of rawIngredients) {
    const clean = String(item ?? "").trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (seenIng.has(lower)) continue;
    seenIng.add(lower);
    detected_ingredients.push(clean.slice(0, 100));
    if (detected_ingredients.length >= 30) break;
  }

  const rawResults = Array.isArray(obj.profile_results)
    ? obj.profile_results
    : Array.isArray(obj.results)
    ? obj.results
    : [];

  // Nếu không đọc được cả thành phần lẫn kết quả hồ sơ nào -> coi như ảnh không đọc được chữ
  if (detected_ingredients.length === 0 && rawResults.length === 0) {
    return {
      is_readable: false,
      unreadable_reason:
        "AI không tìm thấy bảng thành phần rõ ràng trên ảnh này. Hãy xoay mặt sau vỏ hộp có mục 'Thành phần / Ingredients' và chụp lại.",
      product_name: "",
      product_category: "",
      detected_ingredients: [],
      profile_results: [],
    };
  }

  const profile_results: ProfileScanResult[] = requestedProfiles.map(
    (reqProfile, idx) => {
      const matchedRaw =
        rawResults.find(
          (r: unknown) =>
            r &&
            typeof r === "object" &&
            String((r as Record<string, unknown>).profile_id || "") ===
              reqProfile.id
        ) ||
        rawResults.find(
          (r: unknown) =>
            r &&
            typeof r === "object" &&
            String((r as Record<string, unknown>).profile_name || "")
              .toLowerCase()
              .includes(reqProfile.name.toLowerCase())
        ) ||
        rawResults[idx];

      if (!matchedRaw || typeof matchedRaw !== "object") {
        return {
          profile_id: reqProfile.id,
          profile_name: reqProfile.name,
          status: "YELLOW",
          main_reason:
            "Chưa đủ dữ liệu đối chiếu chi tiết cho hồ sơ này, vui lòng kiểm tra lại trực tiếp bảng thành phần.",
          advice: "Đọc kỹ nhãn gốc trên vỏ hộp trước khi sử dụng.",
          matched_substances: [],
        };
      }

      const rObj = matchedRaw as Record<string, unknown>;
      const matched_substances = sanitizeMatchedSubstances(
        rObj.matched_substances
      );
      let status = normalizeStatus(rObj.status);

      // Chốt chặn an toàn: không bao giờ để status nhẹ hơn mức độ chất vi phạm đã phát hiện
      if (matched_substances.some((m) => m.severity === "RED")) {
        status = "RED";
      } else if (
        matched_substances.some((m) => m.severity === "YELLOW") &&
        status === "GREEN"
      ) {
        status = "YELLOW";
      }

      const defaultReason =
        status === "RED"
          ? "Phát hiện thành phần xung đột hoặc không phù hợp với hồ sơ này."
          : status === "YELLOW"
          ? "Có thành phần cần lưu ý thận trọng khi sử dụng."
          : "Không phát hiện thành phần xung đột với hồ sơ này.";

      const defaultAdvice =
        status === "RED"
          ? "Không nên sử dụng; hãy ưu tiên chọn sản phẩm thay thế an toàn hơn."
          : status === "YELLOW"
          ? "Nên thử lượng nhỏ trước hoặc dùng giãn cách theo dõi phản ứng."
          : "Có thể sử dụng theo hướng dẫn tiêu chuẩn của nhà sản xuất.";

      return {
        profile_id: reqProfile.id,
        profile_name: reqProfile.name,
        status,
        main_reason:
          String(rObj.main_reason || "").trim().slice(0, 450) || defaultReason,
        advice: String(rObj.advice || "").trim().slice(0, 350) || defaultAdvice,
        matched_substances,
      };
    }
  );

  const nutrition_facts = sanitizeNutritionFacts(
    obj.nutrition_facts,
    product_name,
    product_category
  );

  return {
    is_readable: true,
    product_name,
    product_category,
    detected_ingredients,
    nutrition_facts,
    profile_results,
  };
}
