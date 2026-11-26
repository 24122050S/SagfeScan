import {
  ReactionLogEntry,
  SuspectedCulprit,
  UserProfile,
} from "../types/safescan";

/**
 * Các dung môi & chất nền trơ cực kỳ phổ biến không phải tác nhân dị ứng đặc hiệu
 * (Loại bỏ khỏi danh sách nghi phạm hàng đầu để không đổ oan cho Nước lọc hay Glycerin!).
 */
const BENIGN_CARRIER_BASES = new Set([
  "water",
  "aqua",
  "nước",
  "nước tinh khiết",
  "purified water",
  "eau",
  "glycerin",
  "glycerine",
  "butylene glycol",
  "propanediol",
  "pentylene glycol",
  "1,2-hexanediol",
  "xanthan gum",
  "carbomer",
  "sodium carbomer",
  "cellulose gum",
  "citric acid",
  "sodium hydroxide",
  "disodium edta",
  "tetrasodium edta",
  "caprylic/capric triglyceride",
  "squalane",
  "gạo trắng",
  "bột gạo",
  "nước suối",
]);

/**
 * Bảng chuẩn hóa tên gọi đồng nghĩa (Canonical Synonyms) + Ghi chú nguy cơ kích ứng phổ biến.
 */
const KNOWN_SENSITIZER_HINTS: Array<{
  canonicalName: string;
  synonyms: string[];
  bonusWeight: number;
  riskNote: string;
}> = [
  {
    canonicalName: "Hương liệu nhân tạo (Fragrance / Parfum)",
    synonyms: ["parfum", "fragrance", "hương liệu", "hương tổng hợp", "linalool", "limonene"],
    bonusWeight: 18,
    riskNote: "Tác nhân số 1 gây viêm da tiếp xúc dị ứng, mẩn đỏ và ngứa rát da.",
  },
  {
    canonicalName: "Cồn khô (Alcohol Denat.)",
    synonyms: ["alcohol denat", "denatured alcohol", "sd alcohol", "ethanol"],
    bonusWeight: 15,
    riskNote: "Dễ gây châm chích, khô căng và suy yếu màng bảo vệ da nhạy cảm.",
  },
  {
    canonicalName: "Polysorbate / Este béo (Isopropyl Myristate)",
    synonyms: [
      "polysorbate 20",
      "polysorbate 60",
      "polysorbate 80",
      "isopropyl myristate",
      "isopropyl palmitate",
      "ethylhexyl palmitate",
    ],
    bonusWeight: 16,
    riskNote: "Thủ phạm ẩn hàng đầu gây lên mụn ẩn li ti và bùng phát mụn nấm Malassezia sau 24–48h.",
  },
  {
    canonicalName: "Đạm sữa bò & Đường sữa (Whey / Casein / Milk / Lactose)",
    synonyms: [
      "whey",
      "casein",
      "caseinate",
      "milk powder",
      "sữa bột",
      "sữa bò",
      "sữa tươi",
      "lactose",
      "phô mai",
      "cheese",
    ],
    bonusWeight: 20,
    riskNote: "Rất hay gây đầy bụng, tiêu chảy, nổi mề đay hoặc lên mụn viêm sau khi ăn uống.",
  },
  {
    canonicalName: "Chất điều vị / Bột ngọt (MSG / INS 621 / 627 / 631)",
    synonyms: [
      "monosodium glutamate",
      "bột ngọt",
      "mì chính",
      "ins 621",
      "e621",
      "chất điều vị",
      "ins 627",
      "ins 631",
    ],
    bonusWeight: 16,
    riskNote: "Có thể gây nóng bừng mặt, tê gáy, đau đầu hoặc khó chịu tiêu hóa ở người nhạy cảm.",
  },
  {
    canonicalName: "Đậu nành & Lecithin đậu nành (Soy)",
    synonyms: ["soy", "soybean", "lecithin đậu nành", "soy lecithin", "đậu nành"],
    bonusWeight: 15,
    riskNote: "Dị nguyên thực phẩm phổ biến ẩn trong bánh kẹo, sô-cô-la, nước xốt và thực phẩm đóng hộp.",
  },
  {
    canonicalName: "Gluten / Bột mì (Wheat)",
    synonyms: ["wheat", "bột mì", "lúa mì", "gluten", "barley", "mạch nha"],
    bonusWeight: 16,
    riskNote: "Có thể gây chướng bụng, rối loạn tiêu hóa, phát ban ở người bất dung nạp Gluten.",
  },
  {
    canonicalName: "Đậu phộng / Hạt cây (Peanuts & Tree Nuts)",
    synonyms: ["peanut", "đậu phộng", "arachis hypogaea", "almond", "hạnh nhân", "cashew", "hạt điều", "walnut", "hazelnut"],
    bonusWeight: 22,
    riskNote: "Nhóm dị nguyên mạnh dễ gây nổi mề đay, sưng môi và phản ứng dị ứng cấp.",
  },
  {
    canonicalName: "Hải sản / Giáp xác & Chiết xuất (Tôm / Cua / Hàu)",
    synonyms: ["shrimp", "tôm", "crab", "cua", "oyster", "dầu hào", "shellfish", "chitosan"],
    bonusWeight: 20,
    riskNote: "Dị nguyên phổ biến gây nổi mề đay, ngứa ngáy sau ăn.",
  },
  {
    canonicalName: "Phẩm màu tổng hợp (Tartrazine INS 102 / Sunset Yellow INS 110)",
    synonyms: ["tartrazine", "ins 102", "e102", "sunset yellow", "ins 110", "e110", "allura red", "ins 129"],
    bonusWeight: 17,
    riskNote: "Phụ gia tạo màu có liên quan đến nổi mề đay mạn tính và kích ứng ở cơ địa mẫn cảm.",
  },
  {
    canonicalName: "Chất bảo quản Phenoxyethanol / Paraben / Methylisothiazolinone",
    synonyms: ["methylparaben", "propylparaben", "methylisothiazolinone", "methylchloroisothiazolinone", "dmdm hydantoin"],
    bonusWeight: 16,
    riskNote: "Nhóm chất bảo quản mỹ phẩm có tỷ lệ gây viêm da dị ứng tiếp xúc đáng kể.",
  },
  {
    canonicalName: "Chất tẩy rửa Sodium Lauryl Sulfate (SLS)",
    synonyms: ["sodium lauryl sulfate", "ammonium lauryl sulfate"],
    bonusWeight: 15,
    riskNote: "Chất tạo bọt mạnh dễ gây bong tróc, mẩn đỏ quanh miệng và hai bên cánh mũi.",
  },
  {
    canonicalName: "Dầu dừa / Bơ thực vật đậm đặc (Coconut Oil / Shea Butter)",
    synonyms: ["cocos nucifera", "coconut oil", "dầu dừa"],
    bonusWeight: 14,
    riskNote: "Chỉ số gây bít tắc lỗ chân lông cao (Comedogenic = 4), dễ gây mụn ẩn trên nền da dầu.",
  },
];

function canonicalizeIngredient(rawIng: string): {
  canonical: string;
  bonusWeight: number;
  riskNote: string;
} | null {
  const cleaned = rawIng
    .replace(/\([^)]*\)/g, " ")
    .replace(/\d+(\.\d+)?\s*%/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 2) return null;
  const lower = rawIng.toLowerCase().trim();
  const cleanedLower = cleaned.toLowerCase();

  if (
    BENIGN_CARRIER_BASES.has(lower) ||
    BENIGN_CARRIER_BASES.has(cleanedLower)
  ) {
    return null;
  }

  for (const hint of KNOWN_SENSITIZER_HINTS) {
    if (hint.synonyms.some((syn) => lower.includes(syn))) {
      return {
        canonical: hint.canonicalName,
        bonusWeight: hint.bonusWeight,
        riskNote: hint.riskNote,
      };
    }
  }

  return {
    canonical: cleaned,
    bonusWeight: 0,
    riskNote:
      "Thành phần xuất hiện lặp lại trong nhiều sản phẩm bạn dùng trước khi khởi phát triệu chứng.",
  };
}

/**
 * Thuật toán "Reaction Detective" — Tìm giao điểm các thành phần xuất hiện lặp lại
 * trong các món đã ăn/bôi 48h qua (kết hợp lịch sử các đợt kích ứng trước của cùng người đó)
 * để khoanh vùng "Thủ phạm ẩn"!
 */
export function investigateHiddenCulprits({
  targetLog,
  allProfileLogs,
  profile,
}: {
  targetLog: ReactionLogEntry;
  allProfileLogs: ReactionLogEntry[];
  profile: UserProfile;
}): SuspectedCulprit[] {
  const products = targetLog.consumedProducts || [];
  if (products.length === 0) return [];

  const totalProducts = products.length;

  // Đếm số sản phẩm trong đợt 48h này chứa từng hoạt chất chuẩn hóa
  const productCountMap = new Map<
    string,
    { count: number; bonus: number; note: string }
  >();

  for (const prod of products) {
    const seenInThisProduct = new Set<string>();
    for (const rawIng of prod.ingredientsList || []) {
      const info = canonicalizeIngredient(rawIng);
      if (!info) continue;
      if (seenInThisProduct.has(info.canonical)) continue;
      seenInThisProduct.add(info.canonical);

      const prev = productCountMap.get(info.canonical);
      if (prev) {
        prev.count += 1;
      } else {
        productCountMap.set(info.canonical, {
          count: 1,
          bonus: info.bonusWeight,
          note: info.riskNote,
        });
      }
    }
  }

  // Đếm thêm số đợt kích ứng trong quá khứ (của cùng thành viên) cũng có mặt chất này
  const historicalLogCountMap = new Map<string, number>();
  for (const log of allProfileLogs) {
    if (log.profileId !== profile.id) continue;
    const seenInLog = new Set<string>();
    for (const prod of log.consumedProducts || []) {
      for (const rawIng of prod.ingredientsList || []) {
        const info = canonicalizeIngredient(rawIng);
        if (!info || seenInLog.has(info.canonical)) continue;
        seenInLog.add(info.canonical);
        historicalLogCountMap.set(
          info.canonical,
          (historicalLogCountMap.get(info.canonical) || 0) + 1
        );
      }
    }
  }

  const profileAllergiesLower = profile.allergies.join(" | ").toLowerCase();
  const suspects: SuspectedCulprit[] = [];

  for (const [canonical, stats] of productCountMap.entries()) {
    const logsCount = historicalLogCountMap.get(canonical) || 1;

    // Khi chọn >= 2 sản phẩm: ưu tiên các chất giao nhau (>= 2 sản phẩm) hoặc xuất hiện ở nhiều đợt log khác nhau
    if (totalProducts >= 2 && stats.count < 2 && logsCount < 2) {
      continue;
    }

    const intersectionRatio = stats.count / totalProducts;
    const rawScore =
      intersectionRatio * 68 +
      stats.bonus +
      Math.min(14, (logsCount - 1) * 7);
    const suspicionScore = Math.min(98, Math.max(25, Math.round(rawScore)));

    const shortKey = canonical.split("(")[0].trim().toLowerCase();
    const alreadyInProfileAllergies =
      profileAllergiesLower.includes(shortKey) ||
      profile.allergies.some((a) =>
        canonical.toLowerCase().includes(a.toLowerCase())
      );

    suspects.push({
      ingredientName: canonical,
      matchedProductsCount: stats.count,
      totalProductsChecked: totalProducts,
      occurrenceAcrossLogs: logsCount,
      suspicionScore,
      knownRiskNote: stats.note,
      alreadyInProfileAllergies,
    });
  }

  return suspects
    .sort(
      (a, b) =>
        b.matchedProductsCount - a.matchedProductsCount ||
        b.suspicionScore - a.suspicionScore
    )
    .slice(0, 6);
}

export const COMMON_REACTION_SYMPTOMS = [
  "Nổi mề đay / Mẩn ngứa da",
  "Lên mụn ẩn / Mụn li ti hàng loạt",
  "Đỏ rát / Châm chích mặt",
  "Đầy bụng / Đau quặn / Tiêu chảy",
  "Sưng môi / Ngứa vòm họng",
  "Khó thở / Nghẹt mũi dị ứng",
];
