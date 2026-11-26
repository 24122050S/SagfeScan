import {
  MatchedSubstance,
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "../types/safescan";
import { DemoProductSample } from "./presets";
import { extractBeneficialIngredients } from "./offlineDictionary";
import { enrichAnalysisWithNutritionFacts } from "./nutritionAndSpeechService";

function includesAny(haystack: string, keywords: string[]): boolean {
  const lower = haystack.toLowerCase();
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

export function analyzeDemoSampleLocally(
  sample: DemoProductSample,
  profiles: UserProfile[]
): ScanAnalysisResponse {
  const ingredientsJoined = sample.ingredientsList.join(" | ");

  const profile_results: ProfileScanResult[] = profiles.map((profile) => {
    const profileText = [
      ...profile.conditions,
      ...profile.active_ingredients,
      ...profile.allergies,
    ].join(" | ");

    const matched: MatchedSubstance[] = [];

    const isPregnant = includesAny(profileText, ["thai", "bầu", "pregnant"]);
    const isBreastfeeding = includesAny(profileText, ["cho con bú"]);
    const isSensitiveSkin = includesAny(profileText, [
      "nhạy cảm",
      "kích ứng",
      "hàng rào",
      "chàm",
      "viêm da",
    ]);
    const usesRetinoid = includesAny(profileText, [
      "tretinoin",
      "retinol",
      "adapalene",
      "differin",
    ]);
    const usesAcid = includesAny(profileText, [
      "bha",
      "aha",
      "salicylic",
      "glycolic",
    ]);
    const hasAlcoholAllergy = includesAny(profileText, [
      "cồn khô",
      "alcohol denat",
    ]);
    const hasFragranceAllergy = includesAny(profileText, [
      "hương liệu",
      "fragrance",
      "parfum",
    ]);
    const hasMilkIssue = includesAny(profileText, [
      "sữa bò",
      "lactose",
      "whey",
      "casein",
      "milk",
    ]);
    const hasPeanutAllergy = includesAny(profileText, [
      "đậu phộng",
      "peanut",
      "dị ứng hạt",
    ]);
    const hasGlutenAllergy = includesAny(profileText, [
      "gluten",
      "lúa mì",
      "bột mì",
    ]);
    const avoidsSugar = includesAny(profileText, ["tiểu đường", "kiêng đường"]);

    if (includesAny(ingredientsJoined, ["retinol"])) {
      if (isPregnant || isBreastfeeding) {
        matched.push({
          name: "Retinol (0.5%)",
          severity: "RED",
          reason:
            "Nhóm Retinoid chống chỉ định sử dụng cho mẹ bầu và cần tránh trong thai kỳ.",
        });
      } else if (usesRetinoid) {
        matched.push({
          name: "Retinol (0.5%)",
          severity: "RED",
          reason:
            "Bạn đang dùng Tretinoin/Retinoid; bôi chồng thêm Retinol 0.5% dễ gây bỏng rát và bong tróc mạnh.",
        });
      }
    }

    if (includesAny(ingredientsJoined, ["salicylic acid"])) {
      if (isPregnant) {
        matched.push({
          name: "Salicylic Acid (BHA 2.0%)",
          severity: "RED",
          reason:
            "BHA 2% kèm AHA nồng độ cao không khuyến nghị dùng tự do trong thai kỳ.",
        });
      } else if (usesAcid || usesRetinoid) {
        matched.push({
          name: "Salicylic Acid (2%) + Glycolic Acid (5%)",
          severity: "YELLOW",
          reason:
            "Dễ gây quá tải tẩy tế bào chết nếu dùng chung buổi tối với treatment hiện có.",
        });
      }
    }

    if (includesAny(ingredientsJoined, ["alcohol denat"])) {
      if (hasAlcoholAllergy) {
        matched.push({
          name: "Alcohol Denat. (Cồn khô)",
          severity: "RED",
          reason:
            "Trùng khớp trực tiếp với danh sách dị ứng Cồn khô trong hồ sơ của bạn.",
        });
      } else if (isSensitiveSkin) {
        matched.push({
          name: "Alcohol Denat. (Cồn khô)",
          severity: "YELLOW",
          reason:
            "Cồn khô đứng đầu bảng thành phần dễ làm khô rát nền da nhạy cảm.",
        });
      }
    }

    if (includesAny(ingredientsJoined, ["parfum", "fragrance"])) {
      if (hasFragranceAllergy) {
        matched.push({
          name: "Parfum (Hương liệu nhân tạo)",
          severity: "RED",
          reason:
            "Trùng khớp mục dị ứng Hương liệu nhân tạo trong hồ sơ cá nhân.",
        });
      } else if (isSensitiveSkin) {
        matched.push({
          name: "Parfum (Hương liệu)",
          severity: "YELLOW",
          reason: "Có nguy cơ gây châm chích nhẹ đối với nền da nhạy cảm.",
        });
      }
    }

    if (
      hasMilkIssue &&
      includesAny(ingredientsJoined, ["milk powder", "whey", "casein", "bơ lạt"])
    ) {
      matched.push({
        name: "Sữa bột nguyên kem, Whey Protein & Casein",
        severity: "RED",
        reason:
          "Chứa trực tiếp đạm sữa bò và Lactose — nguy hiểm cho người dị ứng đạm sữa bò / bất dung nạp Lactose.",
      });
    }

    if (
      hasPeanutAllergy &&
      includesAny(ingredientsJoined, ["đậu phộng", "peanut"])
    ) {
      matched.push({
        name: "Bơ đậu phộng (Peanuts 2%)",
        severity: "RED",
        reason:
          "Chứa đậu phộng — tác nhân gây phản ứng dị ứng nghiêm trọng đối với hồ sơ này.",
      });
    }

    if (hasGlutenAllergy && includesAny(ingredientsJoined, ["gluten", "bột mì"])) {
      matched.push({
        name: "Bột mì (Chứa Gluten)",
        severity: "RED",
        reason: "Chứa Gluten từ bột mì, cần tránh với người kiêng Gluten.",
      });
    }

    if (avoidsSugar && includesAny(ingredientsJoined, ["đường mía"])) {
      matched.push({
        name: "Đường mía tinh luyện",
        severity: "YELLOW",
        reason: "Cần hạn chế lượng dùng với chế độ kiêng đường tinh luyện.",
      });
    }

    let status: ScanStatus = "GREEN";
    if (matched.some((m) => m.severity === "RED")) {
      status = "RED";
    } else if (matched.some((m) => m.severity === "YELLOW")) {
      status = "YELLOW";
    }

    let main_reason =
      "Bảng thành phần lành tính, không phát hiện chất gây dị ứng hay xung đột với hồ sơ này.";
    let advice =
      "Có thể yên tâm lựa chọn sử dụng theo hướng dẫn tiêu chuẩn trên bao bì.";

    if (status === "RED") {
      main_reason = `Phát hiện ${
        matched.filter((m) => m.severity === "RED").length
      } nhóm thành phần xung đột trực tiếp với hồ sơ "${profile.name}".`;
      advice =
        "Không nên mua/sử dụng cho thành viên này; hãy chọn sản phẩm thay thế an toàn hơn.";
    } else if (status === "YELLOW") {
      main_reason = `Có ${matched.length} thành phần cần lưu ý nhẹ cho "${profile.name}".`;
      advice =
        "Nên thử lượng nhỏ trước hoặc dùng giãn cách ngày để tránh kích ứng.";
    }

    return {
      profile_id: profile.id,
      profile_name: profile.name,
      status,
      main_reason,
      advice,
      matched_substances: matched,
    };
  });

  const baseResponse: ScanAnalysisResponse = {
    is_readable: true,
    product_name: sample.title,
    product_category: sample.category,
    detected_ingredients: sample.ingredientsList,
    beneficial_ingredients: extractBeneficialIngredients(
      sample.ingredientsText
    ),
    nutrition_facts: sample.nutritionFacts,
    profile_results,
    mode: "demo",
  };

  return enrichAnalysisWithNutritionFacts(
    baseResponse,
    profiles,
    sample.nutritionFacts
  );
}
