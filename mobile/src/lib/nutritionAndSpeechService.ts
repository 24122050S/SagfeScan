import {
  MatchedSubstance,
  NutritionFactsData,
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "../types/safescan";

export interface NutritionGaugeItem {
  key: "sugars" | "sodium" | "sat_fat" | "energy";
  label: string;
  valueText: string;
  level: ScanStatus;
  levelLabel: string;
  dailyNote: string;
}

const LIQUID_CATEGORY_KEYWORDS = [
  "nước",
  "sữa tươi",
  "sữa hạt",
  "sữa yến mạch",
  "đồ uống",
  "giải khát",
  "tăng lực",
  "trà",
  "nước ép",
  "beverage",
  "drink",
  "milk",
];

export function inferIsLiquidProduct(
  productName: string,
  productCategory: string
): boolean {
  const joined = `${productName} ${productCategory}`.toLowerCase();
  if (joined.includes("sữa bột") || joined.includes("sữa rửa mặt")) {
    return false;
  }
  return LIQUID_CATEGORY_KEYWORDS.some((kw) => joined.includes(kw));
}

function toFiniteNonNegative(val: unknown): number | undefined {
  if (val === null || val === undefined || val === "") return undefined;
  const n = typeof val === "number" ? val : Number(String(val).replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 10) / 10;
}

/**
 * Chuẩn hóa đối tượng NutritionFactsData từ AI / OpenFoodFacts / Storage.
 */
export function sanitizeNutritionFacts(
  raw: unknown,
  productName = "",
  productCategory = ""
): NutritionFactsData | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;

  const energy_kcal = toFiniteNonNegative(obj.energy_kcal ?? obj.calories);
  const sugars_g = toFiniteNonNegative(obj.sugars_g ?? obj.sugar_g);
  let sodium_mg = toFiniteNonNegative(obj.sodium_mg);
  // Nếu đầu vào chỉ có salt_g (muối ăn NaCl tính bằng gam) -> quy đổi 1g muối = 393mg Natri
  if (sodium_mg === undefined && obj.salt_g !== undefined) {
    const saltG = toFiniteNonNegative(obj.salt_g);
    if (saltG !== undefined) {
      sodium_mg = Math.round(saltG * 393);
    }
  }
  const saturated_fat_g = toFiniteNonNegative(
    obj.saturated_fat_g ?? obj.sat_fat_g
  );
  const protein_g = toFiniteNonNegative(obj.protein_g);
  const fiber_g = toFiniteNonNegative(obj.fiber_g);

  const hasAnyMetric =
    energy_kcal !== undefined ||
    sugars_g !== undefined ||
    sodium_mg !== undefined ||
    saturated_fat_g !== undefined ||
    protein_g !== undefined;

  if (!hasAnyMetric) return undefined;

  const is_liquid =
    typeof obj.is_liquid === "boolean"
      ? obj.is_liquid
      : inferIsLiquidProduct(productName, productCategory);

  const defaultBasis = is_liquid ? "Trên 100ml" : "Trên 100g";
  const basis_label =
    typeof obj.basis_label === "string" && obj.basis_label.trim()
      ? obj.basis_label.trim().slice(0, 40)
      : defaultBasis;

  return {
    basis_label,
    energy_kcal,
    sugars_g,
    sodium_mg: sodium_mg !== undefined ? Math.round(sodium_mg) : undefined,
    saturated_fat_g,
    protein_g,
    fiber_g,
    is_liquid,
  };
}

/**
 * Tự động bóc tách chỉ số Bảng Dinh Dưỡng (Nutrition Facts) từ văn bản thô người dùng dán
 * (hỗ trợ cả tiếng Việt & tiếng Anh: Đường/Sugars, Natri/Sodium/Muối/Salt, Béo bão hòa, Kcal).
 */
export function extractNutritionFactsFromText(
  rawText: string,
  productName = "",
  productCategory = ""
): NutritionFactsData | undefined {
  if (!rawText || rawText.length < 5) return undefined;

  const findNum = (regex: RegExp): number | undefined => {
    const m = rawText.match(regex);
    if (!m || !m[1]) return undefined;
    return toFiniteNonNegative(m[1]);
  };

  const energy_kcal = findNum(
    /(?:năng lượng|energy|calories|calo)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*(?:kcal|cal)/i
  );
  const sugars_g = findNum(
    /(?:đường tổng số|hàm lượng đường|tổng đường|sugars?|total sugars?)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*g\b/i
  );

  let sodium_mg = findNum(
    /(?:natri|sodium)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*mg\b/i
  );
  if (sodium_mg === undefined) {
    const sodiumG = findNum(
      /(?:natri|sodium)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*g\b/i
    );
    if (sodiumG !== undefined) {
      sodium_mg = Math.round(sodiumG * 1000);
    }
  }
  if (sodium_mg === undefined) {
    const saltG = findNum(/(?:muối|salt)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*g\b/i);
    if (saltG !== undefined) {
      sodium_mg = Math.round(saltG * 393);
    }
  }

  const saturated_fat_g = findNum(
    /(?:chất béo bão hòa|béo bão hòa|saturated fat)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*g\b/i
  );
  const protein_g = findNum(
    /(?:chất đạm|đạm|protein)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*g\b/i
  );

  const is_liquid =
    /100\s*ml/i.test(rawText) ||
    inferIsLiquidProduct(productName, productCategory);

  return sanitizeNutritionFacts(
    {
      basis_label: is_liquid ? "Trên 100ml" : "Trên 100g",
      energy_kcal,
      sugars_g,
      sodium_mg,
      saturated_fat_g,
      protein_g,
      is_liquid,
    },
    productName,
    productCategory
  );
}

/**
 * Tạo bảng thang đo Đèn Giao Thông Dinh Dưỡng (Traffic Light Nutrition Gauges) để hiển thị trực quan.
 */
export function buildNutritionGauges(
  nf?: NutritionFactsData
): NutritionGaugeItem[] {
  if (!nf) return [];
  const gauges: NutritionGaugeItem[] = [];
  const unitLabel = nf.is_liquid ? "100ml" : "100g";

  if (nf.sugars_g !== undefined) {
    const high = nf.is_liquid ? 11.2 : 22.5;
    const low = nf.is_liquid ? 2.5 : 5.0;
    const level: ScanStatus =
      nf.sugars_g > high ? "RED" : nf.sugars_g > low ? "YELLOW" : "GREEN";
    // Quy đổi ra số thìa cà phê đường (1 thìa cà phê ~ 4g đường) để ông bà & mẹ bầu cực dễ hình dung!
    const teaspoons = Math.round((nf.sugars_g / 4) * 10) / 10;
    gauges.push({
      key: "sugars",
      label: "Đường (Sugars)",
      valueText: `${nf.sugars_g}g / ${unitLabel}`,
      level,
      levelLabel:
        level === "RED"
          ? "Đường cao"
          : level === "YELLOW"
          ? "Đường vừa"
          : "Ít đường",
      dailyNote:
        nf.sugars_g >= 2
          ? `≈ ${teaspoons} thìa cà phê đường / ${unitLabel}`
          : "Hàm lượng đường rất thấp",
    });
  }

  if (nf.sodium_mg !== undefined) {
    const level: ScanStatus =
      nf.sodium_mg > 600 ? "RED" : nf.sodium_mg > 120 ? "YELLOW" : "GREEN";
    const pctWho = Math.round((nf.sodium_mg / 2000) * 100);
    gauges.push({
      key: "sodium",
      label: "Muối Natri (Sodium)",
      valueText: `${nf.sodium_mg}mg / ${unitLabel}`,
      level,
      levelLabel:
        level === "RED"
          ? "Rất mặn"
          : level === "YELLOW"
          ? "Muối vừa"
          : "Ít muối",
      dailyNote: `Chiếm ~${pctWho}% giới hạn Natri cả ngày (WHO 2000mg)`,
    });
  }

  if (nf.saturated_fat_g !== undefined) {
    const high = nf.is_liquid ? 2.5 : 5.0;
    const low = nf.is_liquid ? 0.75 : 1.5;
    const level: ScanStatus =
      nf.saturated_fat_g > high
        ? "RED"
        : nf.saturated_fat_g > low
        ? "YELLOW"
        : "GREEN";
    gauges.push({
      key: "sat_fat",
      label: "Béo bão hòa",
      valueText: `${nf.saturated_fat_g}g / ${unitLabel}`,
      level,
      levelLabel:
        level === "RED" ? "Béo cao" : level === "YELLOW" ? "Vừa phải" : "Thấp",
      dailyNote:
        level === "RED"
          ? "Hạn chế nếu mỡ máu cao / tim mạch"
          : "Mức chất béo bão hòa ổn định",
    });
  }

  if (nf.energy_kcal !== undefined) {
    gauges.push({
      key: "energy",
      label: "Năng lượng",
      valueText: `${nf.energy_kcal} kcal`,
      level: nf.energy_kcal > 400 ? "YELLOW" : "GREEN",
      levelLabel: nf.energy_kcal > 400 ? "Giàu năng lượng" : "Vừa phải",
      dailyNote: `Tính trên ${unitLabel}`,
    });
  }

  return gauges;
}

/**
 * Áp dụng chuẩn ngưỡng định lượng y khoa (Đường / Natri / Chất béo bão hòa) đối chiếu trực tiếp với từng Hồ sơ:
 * - Tiểu đường & Tiểu đường thai kỳ (GDM): nhạy cảm đường lỏng >= 5g/100ml, đặc >= 12g/100g (ĐỎ), kể cả nước ép "không thêm đường"!
 *   Đồng thời nếu sản phẩm nêm chút đường gia vị nhưng tổng đường rất thấp (<= 2g/100g), ghi chú rõ hàm lượng an toàn!
 * - Cao huyết áp / Thận / Ông bà ăn nhạt: Natri >= 400mg/100g báo ĐỎ, 150-399mg báo VÀNG.
 * - Trẻ dưới 1 tuổi (<12 tháng): thận chưa trưởng thành, Natri >= 120mg/100g báo ĐỎ!
 * - Mỡ máu / Tim mạch: Béo bão hòa >= 5g/100g báo ĐỎ.
 */
export function enrichAnalysisWithNutritionFacts(
  analysis: ScanAnalysisResponse,
  profiles: UserProfile[],
  explicitNutrition?: NutritionFactsData
): ScanAnalysisResponse {
  if (!analysis.is_readable) return analysis;

  const nf =
    explicitNutrition ||
    sanitizeNutritionFacts(
      analysis.nutrition_facts,
      analysis.product_name,
      analysis.product_category
    );

  if (!nf) return analysis;

  const unit = nf.is_liquid ? "100ml" : "100g";

  const updatedResults: ProfileScanResult[] = analysis.profile_results.map(
    (pr) => {
      const prof = profiles.find((p) => p.id === pr.profile_id);
      if (!prof) return pr;

      const condText = [...prof.conditions, ...prof.allergies]
        .join(" | ")
        .toLowerCase();

      const hasDiabetesOrGdm =
        condText.includes("tiểu đường") ||
        condText.includes("đái tháo đường") ||
        condText.includes("kiêng đường") ||
        condText.includes("đường huyết");

      const hasHypertensionOrKidney =
        condText.includes("cao huyết áp") ||
        condText.includes("tăng huyết áp") ||
        condText.includes("ăn nhạt") ||
        condText.includes("kiêng muối") ||
        condText.includes("thận");

      const isInfantUnder1 =
        condText.includes("dưới 1 tuổi") || condText.includes("dưới 12 tháng");

      const hasLipidOrHeart =
        condText.includes("mỡ máu") ||
        condText.includes("tim mạch") ||
        condText.includes("cholesterol") ||
        condText.includes("cao huyết áp");

      const extraMatches: MatchedSubstance[] = [];
      let nextStatus: ScanStatus = pr.status;
      let customReasonPrefix = "";

      // 1. Đánh giá định lượng ĐƯỜNG (Sugars)
      if (hasDiabetesOrGdm && nf.sugars_g !== undefined) {
        const redSugarLimit = nf.is_liquid ? 5.0 : 12.0;
        const yellowSugarLimit = nf.is_liquid ? 2.5 : 5.0;
        const tsp = Math.round((nf.sugars_g / 4) * 10) / 10;

        if (nf.sugars_g >= redSugarLimit) {
          extraMatches.push({
            name: `Định lượng Đường cao (${nf.sugars_g}g / ${unit})`,
            severity: "RED",
            reason: `Tương đương ~${tsp} thìa cà phê đường trên ${unit} — vượt ngưỡng an toàn cho người tiểu đường / tiểu đường thai kỳ, dễ làm đường huyết tăng vọt sau ăn!`,
          });
          nextStatus = "RED";
          customReasonPrefix = `Hàm lượng đường cao (${nf.sugars_g}g/${unit} ≈ ${tsp} thìa cà phê) không phù hợp kiểm soát đường huyết. `;
        } else if (nf.sugars_g > yellowSugarLimit) {
          extraMatches.push({
            name: `Định lượng Đường mức vừa (${nf.sugars_g}g / ${unit})`,
            severity: "YELLOW",
            reason: `Chứa ${nf.sugars_g}g đường/${unit} — người tiểu đường / tiểu đường thai kỳ chỉ nên dùng khẩu phần nhỏ sau bữa chính có chất xơ.`,
          });
          if (nextStatus === "GREEN") nextStatus = "YELLOW";
        }
      }

      // 2. Đánh giá định lượng MUỐI NATRI (Sodium)
      if (isInfantUnder1 && nf.sodium_mg !== undefined && nf.sodium_mg >= 120) {
        extraMatches.push({
          name: `Định lượng Muối Natri cao cho trẻ <1 tuổi (${nf.sodium_mg}mg / ${unit})`,
          severity: "RED",
          reason: `Thận của bé dưới 12 tháng chưa lọc được lượng muối ${nf.sodium_mg}mg/${unit} — tuyệt đối tránh nêm mặn cho bé!`,
        });
        nextStatus = "RED";
      } else if (hasHypertensionOrKidney && nf.sodium_mg !== undefined) {
        const pctWho = Math.round((nf.sodium_mg / 2000) * 100);
        if (nf.sodium_mg >= 400) {
          extraMatches.push({
            name: `Định lượng Muối Natri cao (${nf.sodium_mg}mg / ${unit})`,
            severity: "RED",
            reason: `Chiếm tới ${pctWho}% giới hạn muối cả ngày (2000mg) chỉ trong ${unit} — nguy cơ gây giữ nước và tăng vọt huyết áp cho ông bà / người cao huyết áp!`,
          });
          nextStatus = "RED";
          customReasonPrefix =
            customReasonPrefix ||
            `Lượng muối Natri rất cao (${nf.sodium_mg}mg/${unit}) không an toàn cho người cao huyết áp. `;
        } else if (nf.sodium_mg >= 150) {
          extraMatches.push({
            name: `Định lượng Muối Natri trung bình (${nf.sodium_mg}mg / ${unit})`,
            severity: "YELLOW",
            reason: `Chứa ${nf.sodium_mg}mg Natri/${unit} — người ăn nhạt / cao huyết áp nên ăn lượng vừa phải và không chấm thêm nước mắm.`,
          });
          if (nextStatus === "GREEN") nextStatus = "YELLOW";
        }
      }

      // 3. Đánh giá định lượng CHẤT BÉO BÃO HÒA (Saturated Fat)
      if (
        hasLipidOrHeart &&
        nf.saturated_fat_g !== undefined &&
        nf.saturated_fat_g >= 5.0
      ) {
        extraMatches.push({
          name: `Chất béo bão hòa cao (${nf.saturated_fat_g}g / ${unit})`,
          severity: "YELLOW",
          reason: `Chứa ${nf.saturated_fat_g}g chất béo bão hòa/${unit} — cần hạn chế cho người mỡ máu cao, tim mạch và cao huyết áp.`,
        });
        if (nextStatus === "GREEN") nextStatus = "YELLOW";
      }

      if (extraMatches.length === 0) return pr;

      const mergedSubstances = [...extraMatches, ...pr.matched_substances];
      const nextReason = customReasonPrefix
        ? `${customReasonPrefix}${pr.main_reason}`
        : nextStatus !== pr.status
        ? extraMatches[0].reason
        : pr.main_reason;

      const nextAdvice =
        nextStatus === "RED"
          ? "Không nên dùng hoặc chuyển sang sản phẩm ít đường / giảm muối an toàn hơn bên dưới."
          : pr.advice;

      return {
        ...pr,
        status: nextStatus,
        main_reason: nextReason.slice(0, 480),
        advice: nextAdvice,
        matched_substances: mergedSubstances.slice(0, 22),
      };
    }
  );

  return {
    ...analysis,
    nutrition_facts: nf,
    profile_results: updatedResults,
  };
}

function statusSpokenVi(status: ScanStatus): string {
  if (status === "RED") return "Cảnh báo Đèn Đỏ, không nên dùng";
  if (status === "YELLOW") return "Đèn Vàng, cần thận trọng";
  return "Đèn Xanh, an toàn phù hợp";
}

function cleanTextForTts(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .replace(/<=\s*/g, "dưới ")
    .replace(/>=\s*/g, "trên ")
    .replace(/≈/g, "khoảng ")
    .replace(/100ml/gi, "một trăm mi-li-lít")
    .replace(/100g/gi, "một trăm gam")
    .replace(/(\d+(?:[.,]\d+)?)\s*mg\b/gi, "$1 mi-li-gam")
    .replace(/(\d+(?:[.,]\d+)?)\s*g\b/gi, "$1 gam")
    .replace(/(\d+(?:[.,]\d+)?)\s*kcal\b/gi, "$1 ki-lô-ca-lo")
    .trim();
}

/**
 * Biên soạn kịch bản Đọc Giọng Nói Tiếng Việt rõ ràng, mạch lạc, thân thiện cho Ông Bà & Mẹ Bầu.
 */
export function composeVietnameseVoiceScript(
  analysis: ScanAnalysisResponse,
  focusedProfileId?: string
): string {
  if (!analysis.is_readable) {
    return cleanTextForTts(
      "Ảnh bao bì hiện hơi mờ nên ứng dụng chưa đọc rõ chữ. Bác vui lòng giữ thẳng điện thoại cách vỏ hộp mười lăm xăng-ti-mét và chụp lại nhé."
    );
  }

  const results = analysis.profile_results || [];
  if (results.length === 0) {
    return cleanTextForTts(`Đã quét sản phẩm ${analysis.product_name}.`);
  }

  const productTitle = analysis.product_name || "Sản phẩm vừa quét";
  const parts: string[] = [`Kết quả kiểm tra ${productTitle}.`];

  // Nếu có chỉ số Đường / Muối nổi bật thì báo ngắn gọn cho người lớn tuổi nghe rõ
  const nf = analysis.nutrition_facts;
  if (nf && (nf.sugars_g !== undefined || nf.sodium_mg !== undefined)) {
    const unit = nf.is_liquid ? "100ml" : "100g";
    const nutBits: string[] = [];
    if (nf.sugars_g !== undefined) {
      nutBits.push(`Đường ${nf.sugars_g}g trên ${unit}`);
    }
    if (nf.sodium_mg !== undefined) {
      nutBits.push(`Muối Natri ${nf.sodium_mg}mg trên ${unit}`);
    }
    parts.push(`Chỉ số dinh dưỡng: ${nutBits.join(", ")}.`);
  }

  // Nếu đang xem 1 người cụ thể (hoặc chế độ 1 người) -> đọc chi tiết người đó; nếu Cả nhà có người ĐỎ -> nhắc thêm!
  const target =
    results.find((r) => r.profile_id === focusedProfileId) || results[0];

  if (results.length > 1) {
    const redNames = results
      .filter((r) => r.status === "RED")
      .map((r) => r.profile_name);
    if (redNames.length > 0) {
      parts.push(`Lưu ý cả nhà: Có cảnh báo Đèn Đỏ cho ${redNames.join(" và ")}.`);
    }
  }

  parts.push(
    `Chi tiết cho ${target.profile_name}: ${statusSpokenVi(target.status)}. ${
      target.main_reason
    } Khuyến nghị: ${target.advice}`
  );

  return cleanTextForTts(parts.join(" "));
}
