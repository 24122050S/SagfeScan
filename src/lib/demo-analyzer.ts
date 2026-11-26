import {
  MatchedSubstance,
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "@/types/safescan";
import { DemoProductSample } from "@/lib/presets";

function includesAny(haystack: string, keywords: string[]): boolean {
  const lower = haystack.toLowerCase();
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

/**
 * Bộ phân tích mô phỏng thông minh dành riêng cho Nhãn Mẫu (Demo) khi người dùng
 * chưa nhập Gemini API Key — đối chiếu trực tiếp với từng hồ sơ thực tế trong localStorage.
 */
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

    const isPregnant = includesAny(profileText, [
      "thai",
      "bầu",
      "pregnant",
    ]);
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
    const avoidsSugar = includesAny(profileText, [
      "tiểu đường",
      "kiêng đường",
    ]);

    // Kiểm tra Retinol
    if (includesAny(ingredientsJoined, ["retinol"])) {
      if (isPregnant || isBreastfeeding) {
        matched.push({
          name: "Retinol (0.5%)",
          severity: "RED",
          reason:
            "Nhóm Retinoid chống chỉ định sử dụng cho mẹ bầu và cần tránh khi đang mang thai.",
        });
      } else if (usesRetinoid) {
        matched.push({
          name: "Retinol (0.5%)",
          severity: "RED",
          reason:
            "Bạn đang dùng Retinoid/Tretinoin trong chu trình; dùng chồng thêm Retinol 0.5% rất dễ gây bong tróc và bỏng rát da.",
        });
      }
    }

    // Kiểm tra Salicylic Acid / BHA 2% & Glycolic Acid
    if (includesAny(ingredientsJoined, ["salicylic acid"])) {
      if (isPregnant) {
        matched.push({
          name: "Salicylic Acid (BHA 2.0%)",
          severity: "RED",
          reason:
            "BHA nồng độ 2% kết hợp acid tẩy da chết không được khuyến nghị dùng tự do trong thai kỳ.",
        });
      } else if (usesAcid || usesRetinoid) {
        matched.push({
          name: "Salicylic Acid (2%) + Glycolic Acid (5%)",
          severity: "YELLOW",
          reason:
            "Dễ gây quá tải tẩy tế bào chết khi dùng chung buổi với hoạt chất đặc trị hiện có.",
        });
      }
    }

    // Kiểm tra Alcohol Denat (Cồn khô)
    if (includesAny(ingredientsJoined, ["alcohol denat"])) {
      if (hasAlcoholAllergy) {
        matched.push({
          name: "Alcohol Denat. (Cồn khô)",
          severity: "RED",
          reason:
            "Trùng khớp trực tiếp với danh sách dị ứng/kiêng kỵ Cồn khô trong hồ sơ của bạn.",
        });
      } else if (isSensitiveSkin) {
        matched.push({
          name: "Alcohol Denat. (Cồn khô)",
          severity: "YELLOW",
          reason:
            "Cồn khô nằm đầu bảng thành phần có thể làm khô căng và châm chích nền da nhạy cảm.",
        });
      }
    }

    // Kiểm tra Hương liệu
    if (includesAny(ingredientsJoined, ["parfum", "fragrance", "hương vani tổng hợp"])) {
      if (hasFragranceAllergy && includesAny(ingredientsJoined, ["parfum", "fragrance"])) {
        matched.push({
          name: "Parfum (Hương liệu nhân tạo)",
          severity: "RED",
          reason:
            "Trùng khớp với mục dị ứng Hương liệu nhân tạo trong hồ sơ cá nhân.",
        });
      } else if (isSensitiveSkin && includesAny(ingredientsJoined, ["parfum", "fragrance"])) {
        matched.push({
          name: "Parfum (Hương liệu)",
          severity: "YELLOW",
          reason:
            "Có nguy cơ gây mẩn đỏ nhẹ đối với làn da nhạy cảm dễ kích ứng.",
        });
      }
    }

    // Kiểm tra Đạm sữa bò / Lactose
    if (
      hasMilkIssue &&
      includesAny(ingredientsJoined, ["milk powder", "whey", "casein", "bơ lạt"])
    ) {
      matched.push({
        name: "Sữa bột nguyên kem, Whey Protein & Casein",
        severity: "RED",
        reason:
          "Chứa trực tiếp đạm sữa bò và đường Lactose — nguy hiểm cho người dị ứng đạm sữa bò hoặc bất dung nạp Lactose.",
      });
    }

    // Kiểm tra Đậu phộng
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

    // Kiểm tra Gluten
    if (hasGlutenAllergy && includesAny(ingredientsJoined, ["gluten", "bột mì"])) {
      matched.push({
        name: "Bột mì (Chứa Gluten)",
        severity: "RED",
        reason: "Chứa Gluten từ bột mì, không phù hợp với người kiêng/dị ứng Gluten.",
      });
    }

    // Kiểm tra Đường mía
    if (avoidsSugar && includesAny(ingredientsJoined, ["đường mía"])) {
      matched.push({
        name: "Đường mía tinh luyện",
        severity: "YELLOW",
        reason: "Cần kiểm soát lượng ăn vào đối với chế độ kiêng đường tinh luyện.",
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
      main_reason = `Phát hiện ${matched.filter((m) => m.severity === "RED").length} nhóm thành phần xung đột trực tiếp hoặc chống chỉ định với hồ sơ "${profile.name}".`;
      advice =
        "Không nên mua/sử dụng cho hồ sơ này; hãy chọn dòng sản phẩm thay thế không chứa chất vi phạm.";
    } else if (status === "YELLOW") {
      main_reason = `Có ${matched.length} thành phần cần lưu ý nhẹ cho "${profile.name}", chưa đến mức cấm tuyệt đối nhưng cần thận trọng.`;
      advice =
        "Nên thử lượng nhỏ trước (patch test) hoặc dùng giãn cách ngày để đảm bảo an toàn.";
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

  return {
    is_readable: true,
    product_name: sample.title,
    product_category: sample.category,
    detected_ingredients: sample.ingredientsList,
    profile_results,
    mode: "demo",
  };
}
