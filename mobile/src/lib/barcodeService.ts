import {
  NutritionFactsData,
  ScanAnalysisResponse,
  UserProfile,
} from "../types/safescan";
import {
  fetchWithTimeoutAndRetry,
  isScanCancelledError,
} from "./networkResilience";
import {
  analyzeIngredientsOffline,
  extractBeneficialIngredients,
} from "./offlineDictionary";
import {
  enrichAnalysisWithNutritionFacts,
  extractNutritionFactsFromText,
  sanitizeNutritionFacts,
} from "./nutritionAndSpeechService";
import { sanitizeScanAnalysis } from "./responseSanitizer";
import { DEFAULT_GEMINI_MODEL } from "./geminiService";
import { findCatalogByBarcode } from "./vnProductCatalog";

export interface BarcodeProductInfo {
  found: boolean;
  source: "local_catalog" | "open_facts" | "none";
  barcode: string;
  productName: string;
  brand: string;
  category: string;
  ingredientsText: string;
  allergenTags: string[];
  nutritionFacts?: NutritionFactsData;
  imageUrl?: string;
}

const ALLERGEN_TAG_MAP: Record<string, string> = {
  "en:milk": "Milk Powder, Whey, Casein, Lactose",
  "en:peanuts": "Peanuts (Đậu phộng)",
  "en:nuts": "Tree Nuts (Almond, Walnut, Cashew, Hazelnut)",
  "en:gluten": "Wheat Gluten (Bột mì)",
  "en:soybeans": "Soybean (Đậu nành)",
  "en:eggs": "Egg Albumin (Trứng)",
  "en:crustaceans": "Shellfish, Shrimp, Crab (Giáp xác)",
  "en:molluscs": "Squid, Oyster, Scallop (Nhuyễn thể)",
  "en:sesame-seeds": "Sesame (Hạt mè / Vừng)",
  "en:sulphur-dioxide-and-sulphites": "Sulfur Dioxide / Sulfites (INS 220)",
};

const OPEN_DATABASES = [
  {
    name: "OpenFoodFacts",
    defaultCategory: "Thực phẩm / Đồ uống",
    baseUrl: "https://world.openfoodfacts.org/api/v2/product",
  },
  {
    name: "OpenBeautyFacts",
    defaultCategory: "Mỹ phẩm / Chăm sóc cá nhân",
    baseUrl: "https://world.openbeautyfacts.org/api/v2/product",
  },
];

/**
 * Tra cứu Mã Vạch ưu tiên Kho Sản Phẩm Việt Nam Offline trước (0.01s),
 * sau đó mới truy vấn OpenFoodFacts & OpenBeautyFacts.
 */
export async function lookupProductByBarcode(
  rawBarcode: string,
  signal?: AbortSignal
): Promise<BarcodeProductInfo> {
  const barcode = rawBarcode.replace(/[^\d]/g, "").trim();
  if (barcode.length < 7) {
    throw new Error(
      "Mã vạch không hợp lệ. Vui lòng hướng camera vào mã vạch tiêu chuẩn (8–13 chữ số)."
    );
  }

  // 1. Ưu tiên tra tức thì trong Kho Sản Phẩm Phổ Biến Việt Nam (chạy 100% Offline!)
  const localMatch = findCatalogByBarcode(barcode);
  if (localMatch) {
    return {
      found: true,
      source: "local_catalog",
      barcode,
      productName: localMatch.name,
      brand: localMatch.brand,
      category: localMatch.category,
      ingredientsText: localMatch.ingredientsText,
      allergenTags: [],
      nutritionFacts: localMatch.nutritionFacts,
    };
  }

  // 2. Tra tiếp trên OpenFoodFacts & OpenBeautyFacts (lấy cả nutriments định lượng Đường/Muối)
  for (const db of OPEN_DATABASES) {
    const url = `${db.baseUrl}/${encodeURIComponent(
      barcode
    )}.json?fields=product_name,product_name_vi,product_name_en,brands,categories,ingredients_text,ingredients_text_vi,ingredients_text_en,allergens_tags,nutriments,image_front_small_url`;

    try {
      const res = await fetchWithTimeoutAndRetry({
        url,
        timeoutMs: 8500,
        maxRetries: 1,
        externalSignal: signal,
        init: {
          method: "GET",
          headers: {
            Accept: "application/json",
            "User-Agent": "SafeScanAI/1.0 (Mobile Health Scanner)",
          },
        },
      });

      if (!res.ok) continue;
      const json = await res.json();
      if (json?.status !== 1 || !json?.product) continue;

      const p = json.product;
      const rawName =
        p.product_name_vi || p.product_name || p.product_name_en || "";
      const brand = String(p.brands || "").trim();
      const productName =
        [brand, rawName].filter(Boolean).join(" — ").trim() ||
        `Sản phẩm mã vạch ${barcode}`;

      const ingredientsText = String(
        p.ingredients_text_vi ||
        p.ingredients_text ||
        p.ingredients_text_en ||
        ""
      ).trim();

      const rawTags: string[] = Array.isArray(p.allergens_tags)
        ? p.allergens_tags
        : [];
      const allergenTags = rawTags.map(
        (tag) => ALLERGEN_TAG_MAP[tag] || tag.replace(/^[a-z]{2}:/, "")
      );

      const categoryLabel =
        String(p.categories || "")
          .split(",")[0]
          ?.trim() || db.defaultCategory;

      const nut =
        p.nutriments && typeof p.nutriments === "object"
          ? (p.nutriments as Record<string, unknown>)
          : undefined;
      const openFactsNutrition = nut
        ? sanitizeNutritionFacts(
            {
              energy_kcal: nut["energy-kcal_100g"] ?? nut.energy_kcal,
              sugars_g: nut.sugars_100g,
              sodium_mg:
                typeof nut.sodium_100g === "number"
                  ? Math.round(nut.sodium_100g * 1000)
                  : undefined,
              salt_g: nut.salt_100g,
              saturated_fat_g: nut["saturated-fat_100g"],
              protein_g: nut.proteins_100g,
              fiber_g: nut.fiber_100g,
            },
            productName,
            categoryLabel
          )
        : undefined;

      if (
        ingredientsText.length > 2 ||
        allergenTags.length > 0 ||
        openFactsNutrition
      ) {
        return {
          found: true,
          source: "open_facts",
          barcode,
          productName,
          brand,
          category: categoryLabel,
          ingredientsText,
          allergenTags,
          nutritionFacts: openFactsNutrition,
          imageUrl:
            typeof p.image_front_small_url === "string"
              ? p.image_front_small_url
              : undefined,
        };
      }
    } catch (err) {
      if (isScanCancelledError(err)) throw err;
    }
  }

  return {
    found: false,
    source: "none",
    barcode,
    productName: "",
    brand: "",
    category: "",
    ingredientsText: "",
    allergenTags: [],
  };
}

export async function analyzeIngredientsTextSmart({
  ingredientsText,
  productName = "Sản phẩm kiểm tra thành phần",
  productCategory = "Kiểm tra văn bản thành phần",
  allergenTags = [],
  nutritionFacts,
  profiles,
  apiKey,
  model,
  preferOffline = false,
  barcode,
  modeOverride,
  signal,
}: {
  ingredientsText: string;
  productName?: string;
  productCategory?: string;
  allergenTags?: string[];
  nutritionFacts?: NutritionFactsData;
  profiles: UserProfile[];
  apiKey?: string;
  model?: string;
  preferOffline?: boolean;
  barcode?: string;
  modeOverride?: ScanAnalysisResponse["mode"];
  signal?: AbortSignal;
}): Promise<ScanAnalysisResponse> {
  const startedAt = Date.now();
  const cleanKey = (apiKey || "").trim();
  const beneficial = extractBeneficialIngredients(ingredientsText);
  const resolvedNutrition =
    nutritionFacts ||
    extractNutritionFactsFromText(ingredientsText, productName, productCategory);

  if (preferOffline || !cleanKey) {
    const offlineResult = analyzeIngredientsOffline({
      rawIngredientsText: ingredientsText,
      productName,
      productCategory,
      profiles,
      extraAllergenTags: allergenTags,
    });
    const enriched = enrichAnalysisWithNutritionFacts(
      offlineResult,
      profiles,
      resolvedNutrition
    );
    return {
      ...enriched,
      beneficial_ingredients: beneficial,
      mode: modeOverride || (barcode ? "barcode" : "offline"),
      barcode,
      duration_ms: Date.now() - startedAt,
    };
  }

  const targetModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    targetModel
  )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  try {
    const res = await fetchWithTimeoutAndRetry({
      url: endpoint,
      timeoutMs: 12_000,
      maxRetries: 1,
      externalSignal: signal,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Bạn là SafeScan AI. Hãy phân tích bảng thành phần sản phẩm dưới đây đối chiếu với từng hồ sơ người dùng.
Lưu ý: Phân biệt rõ cồn béo dưỡng ẩm an toàn (Cetearyl/Cetyl/Stearyl Alcohol) với cồn khô (Alcohol Denat). Lưu ý mã phụ gia INS/E-number và chống chỉ định mật ong cho trẻ <1 tuổi, thiếu men G6PD, hen suyễn Sulfite. Giải thích tiếng Việt đời thường.
Tên sản phẩm: ${productName}
Nhóm: ${productCategory}
Bảng thành phần: ${ingredientsText}
Cảnh báo dị ứng đi kèm: ${allergenTags.join(", ") || "Không có"}

Hồ sơ người dùng:
${JSON.stringify({ profiles }, null, 2)}

Trả về JSON gồm: is_readable (true), product_name, product_category, detected_ingredients (mảng chuỗi), profile_results (mảng gồm profile_id, profile_name, status RED/YELLOW/GREEN, main_reason, advice, matched_substances [{name, severity RED/YELLOW, reason}]).`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      },
    });

    if (res.ok) {
      const data = await res.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || "")
          .join("") || "";

      if (rawText) {
        const sanitized = sanitizeScanAnalysis(rawText, profiles);
        const enriched = enrichAnalysisWithNutritionFacts(
          sanitized,
          profiles,
          resolvedNutrition || sanitized.nutrition_facts
        );
        return {
          ...enriched,
          product_name: productName || enriched.product_name,
          beneficial_ingredients: beneficial,
          mode: modeOverride || (barcode ? "barcode" : "gemini"),
          model_used: targetModel,
          barcode,
          duration_ms: Date.now() - startedAt,
        };
      }
    }
  } catch (err) {
    if (isScanCancelledError(err)) throw err;
  }

  const fallbackOffline = analyzeIngredientsOffline({
    rawIngredientsText: ingredientsText,
    productName,
    productCategory,
    profiles,
    extraAllergenTags: allergenTags,
  });
  const enrichedFallback = enrichAnalysisWithNutritionFacts(
    fallbackOffline,
    profiles,
    resolvedNutrition
  );

  return {
    ...enrichedFallback,
    beneficial_ingredients: beneficial,
    mode: modeOverride || (barcode ? "barcode" : "offline"),
    barcode,
    duration_ms: Date.now() - startedAt,
  };
}
