import {
  RetailChain,
  ScanAnalysisResponse,
  SmartSwapRecommendation,
  SwapSegment,
  UserProfile,
} from "../types/safescan";
import {
  analyzeIngredientsOffline,
  extractBeneficialIngredients,
} from "./offlineDictionary";

interface SwapCatalogCandidate {
  id: string;
  name: string;
  brand: string;
  emoji: string;
  segment: SwapSegment;
  priceHint: string;
  retailers: RetailChain[];
  searchKeyword: string;
  strengthNote: string;
  ingredientsText: string;
}

/**
 * Danh mục các sản phẩm thay thế lành tính (Smart Swap) dễ tìm mua tại
 * WinMart, Co.opmart, Guardian, Hasaki, Con Cưng & Bách Hóa Xanh ở Việt Nam.
 */
const SMART_SWAP_CANDIDATES: SwapCatalogCandidate[] = [
  // === 1. KEM CHỐNG NẮNG LÀNH TÍNH (THAY CHO KCN HÓA HỌC / CỒN KHÔ / HƯƠNG LIỆU) ===
  {
    id: "swap-sun-anessa-mild",
    name: "Sữa Chống Nắng Anessa Moisture UV Sunscreen Mild Milk SPF50+",
    brand: "Anessa (Bản Hồng Nhạy Cảm)",
    emoji: "☀️",
    segment: "sunscreen",
    priceHint: "~495.000đ / 60ml",
    retailers: ["Hasaki", "Guardian", "WinMart"],
    searchKeyword: "Anessa Mild Milk SPF50 chính hãng",
    strengthNote:
      "Không cồn khô, không hương liệu, không Paraben — dùng được cho mẹ bầu, da nhạy cảm & trẻ từ 6 tháng.",
    ingredientsText:
      "Water, Dimethicone, Zinc Oxide, Titanium Dioxide, Caprylyl Methicone, Glycerin, Butylene Glycol, Squalane, Sodium Hyaluronate, Dipotassium Glycyrrhizate.",
  },
  {
    id: "swap-sun-torriden-mild",
    name: "Kem Chống Nắng Thuần Vật Lý Torriden Dive-In Mild Sun Cream SPF50+",
    brand: "Torriden",
    emoji: "🛡️",
    segment: "sunscreen",
    priceHint: "~320.000đ / 60ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "Torriden Dive In Mild Sun Cream",
    strengthNote:
      "100% màng lọc khoáng chất Kẽm Oxit kèm 10 loại Hyaluronic Acid & B5 làm dịu, không cay mắt.",
    ingredientsText:
      "Water, Zinc Oxide, Cyclohexasiloxane, Butyloctyl Salicylate, Propanediol, Panthenol (Vitamin B5), Sodium Hyaluronate, Ceramide NP, Centella Asiatica Extract, Allantoin.",
  },
  {
    id: "swap-sun-skin1004-airfit",
    name: "Kem Chống Nắng Vật Lý Rau Má Skin1004 Madagascar Centella Air-Fit Plus",
    brand: "Skin1004",
    emoji: "🌿",
    segment: "sunscreen",
    priceHint: "~265.000đ / 50ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "Skin1004 Centella Air Fit Suncream Plus",
    strengthNote:
      "Chống nắng vật lý Zinc Oxide kết hợp Niacinamide & Rau má lành tính cho da mụn nhạy cảm.",
    ingredientsText:
      "Centella Asiatica Extract, Cyclopentasiloxane, Zinc Oxide, Butyloctyl Salicylate, Titanium Dioxide, Propanediol, Niacinamide, Glycerin, Madecassoside.",
  },

  // === 2. SERUM / ĐẶC TRỊ MỤN & THÂM AN TOÀN (THAY CHO RETINOL / BHA CAO / ARBUTIN) ===
  {
    id: "swap-serum-ordinary-azelaic",
    name: "Kem Dưỡng Giảm Mụn Mờ Thâm The Ordinary Azelaic Acid Suspension 10%",
    brand: "The Ordinary",
    emoji: "🧪",
    segment: "serum_treatment",
    priceHint: "~295.000đ / 30ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "The Ordinary Azelaic Acid 10",
    strengthNote:
      "Azelaic Acid là hoạt chất vàng được bác sĩ khuyên dùng thay thế Retinol/BHA để trị mụn & thâm trong thai kỳ.",
    ingredientsText:
      "Aqua, Isodecyl Neopentanoate, Dimethicone, Azelaic Acid (10%), Dimethicone/Bis-Isobutyl PPG-20 Crosspolymer, Tocopherol, Xanthan Gum.",
  },
  {
    id: "swap-serum-skin1004-centella",
    name: "Tinh Chất Rau Má Phục Hồi Da Skin1004 Madagascar Centella Ampoule",
    brand: "Skin1004",
    emoji: "🌱",
    segment: "serum_treatment",
    priceHint: "~275.000đ / 55ml",
    retailers: ["Hasaki", "Guardian", "Co.opmart"],
    searchKeyword: "Tinh chất rau má Skin1004 Centella Ampoule",
    strengthNote:
      "Bảng thành phần tối giản 100% chiết xuất Rau má, không xung đột với Tretinoin/Retinol hay BHA.",
    ingredientsText:
      "Water, Glycerin, Butylene Glycol, Centella Asiatica Extract, 1,2-Hexanediol, Cellulose Gum, Ethylhexylglycerin.",
  },
  {
    id: "swap-serum-torriden-ha-b5",
    name: "Serum Cấp Ẩm Phục Hồi B5 Torriden Dive-In Low Molecular Hyaluronic Acid",
    brand: "Torriden",
    emoji: "💧",
    segment: "serum_treatment",
    priceHint: "~340.000đ / 50ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "Serum Torriden Dive In Hyaluronic Acid B5",
    strengthNote:
      "Phức hợp 5D Hyaluronic Acid + Panthenol B5 + Madecassoside, không cồn, không hương liệu, không gây mụn nấm.",
    ingredientsText:
      "Water, Butylene Glycol, Glycerin, Dipropylene Glycol, 1,2-Hexanediol, Panthenol (Vitamin B5), Sodium Hyaluronate, Madecassoside, Ceramide NP, Allantoin.",
  },

  // === 3. SỮA RỬA MẶT & TẨY TRANG DỊU NHẸ (THAY CHO SLS / CỒN KHÔ / HƯƠNG LIỆU) ===
  {
    id: "swap-clean-simple-gel",
    name: "Sữa Rửa Mặt Dạng Gel Simple Kind To Skin Refreshing Facial Wash",
    brand: "Simple",
    emoji: "🫧",
    segment: "cleanser",
    priceHint: "~99.000đ / 150ml",
    retailers: ["WinMart", "Co.opmart", "Guardian", "Hasaki"],
    searchKeyword: "Sữa rửa mặt Simple Refreshing Facial Wash",
    strengthNote:
      "0% xà phòng SLS, 0% cồn, 0% hương liệu nhân tạo, 0% Paraben — cực dễ mua tại mọi siêu thị.",
    ingredientsText:
      "Aqua, Cocamidopropyl Betaine, Propylene Glycol, Hydroxypropyl Methylcellulose, Panthenol (Vitamin B5), Tocopheryl Acetate, Pantolactone, Sodium Hydroxide.",
  },
  {
    id: "swap-clean-cetaphil",
    name: "Sữa Rửa Mặt Dịu Nhẹ Cetaphil Gentle Skin Cleanser (Bản Mới B3 + B5)",
    brand: "Cetaphil",
    emoji: "🧴",
    segment: "cleanser",
    priceHint: "~155.000đ / 125ml",
    retailers: ["Guardian", "Hasaki", "WinMart", "Co.opmart"],
    searchKeyword: "Sữa rửa mặt Cetaphil Gentle Skin Cleanser",
    strengthNote:
      "Công thức chuẩn da liễu chứa Glycerin, Vitamin B5 & Niacinamide (cồn béo Cetearyl Alcohol dưỡng ẩm an toàn).",
    ingredientsText:
      "Aqua, Glycerin, Cetearyl Alcohol, Panthenol (Vitamin B5), Niacinamide, Pantolactone, Xanthan Gum, Sodium Cocoyl Isethionate, Citric Acid.",
  },
  {
    id: "swap-clean-bioderma-pink",
    name: "Nước Tẩy Trang Dịu Nhẹ Bioderma Sensibio H2O (Nắp Hồng)",
    brand: "Bioderma",
    emoji: "🌸",
    segment: "cleanser",
    priceHint: "~395.000đ / 500ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "Nước tẩy trang Bioderma Sensibio H2O 500ml",
    strengthNote:
      "Không cồn, không hương liệu, không Paraben, không cần rửa lại với nước, an toàn cho cả vùng mắt nhạy cảm.",
    ingredientsText:
      "Water (Aqua), PEG-6 Caprylic/Capric Glycerides, Fructooligosaccharides, Mannitol, Xylitol, Rhamnose, Cucumis Sativus Fruit Extract, Propylene Glycol.",
  },

  // === 4. KEM DƯỠNG ẨM PHỤC HỒI (AN TOÀN CHO CẢ THAI KỲ, DA CHÀM & MỤN NẤM) ===
  {
    id: "swap-cream-sebamed-gel",
    name: "Gel Dưỡng Ẩm Giảm Kích Ứng Sebamed Clear Face Care Gel pH 5.5",
    brand: "Sebamed (Đức)",
    emoji: "🧊",
    segment: "moisturizer",
    priceHint: "~225.000đ / 50ml",
    retailers: ["Guardian", "Hasaki"],
    searchKeyword: "Gel dưỡng ẩm Sebamed Clear Face Care Gel",
    strengthNote:
      "Không dầu béo (100% Fungal-Acne Safe), không cồn, không hương liệu, chứa Panthenol B5 & Lô hội.",
    ingredientsText:
      "Aqua, Aloe Barbadensis Leaf Juice, Propylene Glycol, Glycerin, Sorbitol, Panthenol (Vitamin B5), Sodium Hyaluronate, Allantoin, Sodium Carbomer, Phenoxyethanol.",
  },
  {
    id: "swap-cream-cerave-pm",
    name: "Kem Dưỡng Ẩm Phục Hồi Hàng Rào Da CeraVe Moisturizing Cream",
    brand: "CeraVe",
    emoji: "🏺",
    segment: "moisturizer",
    priceHint: "~165.000đ / 50ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "Kem dưỡng ẩm CeraVe Moisturizing Cream",
    strengthNote:
      "Chứa 3 loại Ceramide thiết yếu & Hyaluronic Acid, không hương liệu, dùng được cho da chàm/viêm da cơ địa.",
    ingredientsText:
      "Aqua, Glycerin, Cetearyl Alcohol, Caprylic/Capric Triglyceride, Cetyl Alcohol, Ceramide NP, Ceramide AP, Ceramide EOP, Sodium Hyaluronate, Phytosphingosine, Tocopherol.",
  },
  {
    id: "swap-cream-lrp-b5",
    name: "Kem Dưỡng Làm Dịu Phục Hồi La Roche-Posay Cicaplast Baume B5+",
    brand: "La Roche-Posay",
    emoji: "🩹",
    segment: "moisturizer",
    priceHint: "~285.000đ / 40ml",
    retailers: ["Hasaki", "Guardian"],
    searchKeyword: "Kem dưỡng La Roche Posay Cicaplast Baume B5",
    strengthNote:
      "Panthenol 5% + Madecassoside rau má phục hồi da đang bong tróc do treatment, không cồn khô, không hương liệu.",
    ingredientsText:
      "Aqua, Hydrogenated Polyisobutene, Dimethicone, Glycerin, Butyrospermum Parkii Butter (Shea Butter), Panthenol (5%), Propanediol, Madecassoside, Centella Asiatica Leaf Extract, Zinc Gluconate.",
  },

  // === 5. SỮA THỰC VẬT THAY THẾ SỮA BÒ (0% ĐẠM SỮA BÒ, 0% LACTOSE) ===
  {
    id: "swap-milk-oatside-original",
    name: "Sữa Yến Mạch Thuần Chay Oatside Barista / Original Không Đường Tinh Luyện",
    brand: "Oatside",
    emoji: "🌾",
    segment: "milk_dairy_alt",
    priceHint: "~75.000đ / Hộp 1L",
    retailers: ["WinMart", "Co.opmart", "Bách Hóa Xanh"],
    searchKeyword: "Sữa yến mạch Oatside 1L chính hãng",
    strengthNote:
      "0% đạm sữa bò (Whey/Casein), 0% Lactose, không đậu nành, không hạt cây, bổ sung Canxi tự nhiên.",
    ingredientsText:
      "Nước suối núi, Sữa yến mạch nướng (Oat Milk 10%), Dầu hạt cải ép lạnh, Canxi cacbonat, Muối biển nhẹ.",
  },
  {
    id: "swap-milk-rice-organic",
    name: "Sữa Gạo Lứt Hữu Cơ Không Đường Bổ Sung Canxi",
    brand: "Sữa Gạo Hữu Cơ",
    emoji: "🍚",
    segment: "milk_dairy_alt",
    priceHint: "~62.000đ / Lốc",
    retailers: ["Co.opmart", "WinMart", "Con Cưng"],
    searchKeyword: "Sữa gạo lứt hữu cơ không đường hộp",
    strengthNote:
      "Làm từ gạo lứt hữu cơ lành tính nhất cho cơ địa đa dị ứng (không sữa bò, không đậu phộng, không hạt cây, không Gluten).",
    ingredientsText:
      "Nước tinh khiết, Gạo lứt hữu cơ (14%), Dầu hướng dương hữu cơ, Canxi từ tảo biển, Chất xơ hòa tan Inulin, Vitamin D3.",
  },
  {
    id: "swap-milk-137-walnut-almond",
    name: "Sữa Hạt Hạnh Nhân Nguyên Chất Không Đường 137 Degrees",
    brand: "137 Degrees",
    emoji: "🥛",
    segment: "milk_dairy_alt",
    priceHint: "~98.000đ / Hộp 1L",
    retailers: ["WinMart", "Co.opmart", "Bách Hóa Xanh"],
    searchKeyword: "Sữa hạt hạnh nhân không đường 137 Degrees",
    strengthNote:
      "0% sữa bò, 0% Lactose, 0% đường mía tinh luyện (tự động ẩn nếu hồ sơ có dị ứng hạt cây).",
    ingredientsText:
      "Sữa hạt hạnh nhân tươi nguyên chất (Almond 94%), Chiết xuất hạt hướng dương (5%), Mật hoa dừa hữu cơ (1%).",
  },

  // === 6. BÁNH ĂN DẶM, BÚN GẠO LỨT & ĐỒ ĂN VẶT SẠCH (0% BỘT NGỌT, 0% SỮA BÒ, 0% MẬT ONG) ===
  {
    id: "swap-snack-gerber-rice",
    name: "Bánh Gạo Hữu Cơ Ăn Dặm Cho Bé (Không Muối, Không Mật Ong, Không Sữa)",
    brand: "Bánh Gạo Hữu Cơ",
    emoji: "🍘",
    segment: "snack_noodle_baby",
    priceHint: "~69.000đ / Hộp",
    retailers: ["Con Cưng", "WinMart", "Co.opmart"],
    searchKeyword: "Bánh gạo hữu cơ ăn dặm cho bé không đường muối",
    strengthNote:
      "100% gạo hữu cơ & trái cây nghiền: không mật ong (an toàn cho bé <1 tuổi), không sữa bò, không bột ngọt, không muối.",
    ingredientsText:
      "Bột gạo trắng hữu cơ (92%), Nước ép táo hữu cơ (8%), Vitamin B1.",
  },
  {
    id: "swap-noodle-brown-rice",
    name: "Bún / Phở Gạo Lứt Khô Hữu Cơ Không Chất Điều Vị & Không Gluten",
    brand: "Bích Chi / Gạo Lứt Việt",
    emoji: "🍜",
    segment: "snack_noodle_baby",
    priceHint: "~38.000đ / Gói 300g",
    retailers: ["Co.opmart", "WinMart", "Bách Hóa Xanh"],
    searchKeyword: "Bún gạo lứt hữu cơ không phẩm màu",
    strengthNote:
      "Làm từ 100% gạo lứt: không bột mì Gluten, không bột ngọt INS 621, không phẩm màu tổng hợp, không tôm hải sản.",
    ingredientsText: "Gạo lứt đỏ tuyển chọn (99.5%), Nước tinh khiết.",
  },

  // === 7. ĐỒ UỐNG GIẢI KHÁT SẠCH (0% CAFFEINE, 0% SULFITE, 0% ĐƯỜNG HÓA HỌC) ===
  {
    id: "swap-drink-cocoxim",
    name: "Nước Dừa Tươi Đóng Hộp Cocoxim 100% Dừa Xiêm Xanh Nguyên Chất",
    brand: "Cocoxim (Betrimex)",
    emoji: "🥥",
    segment: "beverage",
    priceHint: "~28.000đ / Hộp 1L",
    retailers: ["WinMart", "Co.opmart", "Bách Hóa Xanh"],
    searchKeyword: "Nước dừa tươi Cocoxim 100 nguyên chất",
    strengthNote:
      "100% nước dừa xiêm tự nhiên: không Caffeine/Taurine, không mật ong, không chất bảo quản Sulfite, không màu nhân tạo.",
    ingredientsText: "Nước dừa xiêm tươi nguyên chất 100%.",
  },
  {
    id: "swap-drink-herbal-tea",
    name: "Trà Thảo Mộc Hoa Cúc Gạo Lứt Không Caffeine",
    brand: "Trà Thảo Mộc Tự Nhiên",
    emoji: "🍵",
    segment: "beverage",
    priceHint: "~55.000đ / Hộp 20 túi lọc",
    retailers: ["WinMart", "Co.opmart", "Guardian"],
    searchKeyword: "Trà gạo lứt hoa cúc không caffeine túi lọc",
    strengthNote:
      "0% Caffeine, 0% đường tinh luyện, 0% Gluten, thư giãn nhẹ nhàng cho mẹ bầu và người mất ngủ.",
    ingredientsText: "Gạo lứt rang (75%), Hoa cúc trắng sấy lạnh (25%).",
  },
];

function inferProductSegment(analysis: ScanAnalysisResponse): SwapSegment {
  const text = `${analysis.product_name} ${analysis.product_category} ${(
    analysis.detected_ingredients || []
  ).join(" ")}`.toLowerCase();

  if (
    text.includes("chống nắng") ||
    text.includes("sunscreen") ||
    text.includes("sun ") ||
    text.includes("spf") ||
    text.includes("oxybenzone") ||
    text.includes("octinoxate")
  ) {
    return "sunscreen";
  }

  if (
    text.includes("rửa mặt") ||
    text.includes("tẩy trang") ||
    text.includes("cleanser") ||
    text.includes("micellar") ||
    text.includes("sữa tắm") ||
    text.includes("sodium lauryl sulfate")
  ) {
    return "cleanser";
  }

  if (
    text.includes("serum") ||
    text.includes("tinh chất") ||
    text.includes("ampoule") ||
    text.includes("peel") ||
    text.includes("dung dịch loại bỏ tế bào chết") ||
    text.includes("retinol") ||
    text.includes("arbutin") ||
    text.includes("hydroquinone")
  ) {
    return "serum_treatment";
  }

  if (
    text.includes("kem dưỡng") ||
    text.includes("cream") ||
    text.includes("lotion") ||
    text.includes("gel dưỡng") ||
    text.includes("baume") ||
    text.includes("mỹ phẩm") ||
    text.includes("dược mỹ phẩm") ||
    text.includes("aqua")
  ) {
    return "moisturizer";
  }

  if (
    text.includes("sữa tươi") ||
    text.includes("sữa bột") ||
    text.includes("sữa đặc") ||
    text.includes("sữa hạt") ||
    text.includes("milk") ||
    text.includes("whey") ||
    text.includes("sữa chua")
  ) {
    return "milk_dairy_alt";
  }

  if (
    text.includes("nước tăng lực") ||
    text.includes("trà ") ||
    text.includes("đồ uống") ||
    text.includes("giải khát") ||
    text.includes("red bull") ||
    text.includes("taurine") ||
    text.includes("cà phê")
  ) {
    return "beverage";
  }

  return "snack_noodle_baby";
}

/**
 * Tạo đường dẫn Tiếp Thị Liên Kết (Affiliate) chính hãng tới gian hàng Shopee Mall & Lazada Mall
 * kèm tham số định danh đối tác để ghi nhận hoa hồng tự động.
 */
export function buildAffiliateLinks(
  searchKeyword: string,
  productId: string,
  shopeeAffiliateId = "safescan_vn",
  lazadaAffiliateId = "safescan_vn"
): { shopeeMallUrl: string; lazadaMallUrl: string } {
  const cleanShopeeId = encodeURIComponent(
    shopeeAffiliateId.trim() || "safescan_vn"
  );
  const cleanLazadaId = encodeURIComponent(
    lazadaAffiliateId.trim() || "safescan_vn"
  );
  const encodedQuery = encodeURIComponent(searchKeyword.trim());
  const subId = encodeURIComponent(`smartswap_${productId}`);

  // Link lọc thẳng gian hàng chính hãng Shopee Mall (mall=1) + UTM Affiliate chuẩn
  const shopeeMallUrl = `https://shopee.vn/search?keyword=${encodedQuery}&mall=1&utm_source=an_${cleanShopeeId}&utm_medium=affiliates&utm_campaign=safescan_smart_swap&utm_content=${subId}`;

  // Link lọc gian hàng Lazada Mall + Tracking PID Affiliate
  const lazadaMallUrl = `https://www.lazada.vn/catalog/?q=${encodedQuery}&service=lazmall&laz_trackid=2:mm_${cleanLazadaId}:safescan:${subId}`;

  return { shopeeMallUrl, lazadaMallUrl };
}

/**
 * Tìm tối đa 3 sản phẩm thay thế cùng phân khúc:
 * - BẮT BUỘC kiểm tra từng ứng viên qua bộ đối chiếu `analyzeIngredientsOffline` với toàn bộ hồ sơ hiện tại
 * - CHỈ TRẢ VỀ những ứng viên đạt chuẩn 🟢 XANH tuyệt đối (0 chất vi phạm cho mọi thành viên đang quét)!
 */
export function getSmartSwapRecommendations({
  currentAnalysis,
  profiles,
  shopeeAffiliateId,
  lazadaAffiliateId,
  maxItems = 3,
}: {
  currentAnalysis: ScanAnalysisResponse;
  profiles: UserProfile[];
  shopeeAffiliateId?: string;
  lazadaAffiliateId?: string;
  maxItems?: number;
}): SmartSwapRecommendation[] {
  const targetSegment = inferProductSegment(currentAnalysis);

  // Thu thập tên các chất vừa gây Đèn Đỏ / Đèn Vàng để giải thích rõ cho người mua
  const violatedNames = Array.from(
    new Set(
      (currentAnalysis.profile_results || []).flatMap((r) =>
        (r.matched_substances || []).map((m) => m.name.split("(")[0].trim())
      )
    )
  ).slice(0, 2);

  const sameSegmentPool = SMART_SWAP_CANDIDATES.filter(
    (c) => c.segment === targetSegment
  );

  // Nếu phân khúc mỹ phẩm gần nhau có ít hơn 2 kết quả sau khi lọc dị ứng chéo, mở rộng sang nhóm phục hồi kế cận
  const fallbackPool =
    targetSegment === "serum_treatment" || targetSegment === "sunscreen"
      ? SMART_SWAP_CANDIDATES.filter((c) => c.segment === "moisturizer")
      : [];

  const fullPool = [...sameSegmentPool, ...fallbackPool];
  const currentNameLower = (currentAnalysis.product_name || "").toLowerCase();

  const verifiedSwaps: SmartSwapRecommendation[] = [];

  for (const candidate of fullPool) {
    if (verifiedSwaps.length >= maxItems) break;

    // Không gợi ý trùng lại chính sản phẩm vừa quét
    if (
      currentNameLower &&
      candidate.name.toLowerCase().includes(currentNameLower)
    ) {
      continue;
    }

    // CHỐT CHẶN AN TOÀN: Chạy kiểm tra thực tế bảng thành phần ứng viên với toàn bộ hồ sơ người dùng!
    const safetyCheck = analyzeIngredientsOffline({
      rawIngredientsText: candidate.ingredientsText,
      productName: candidate.name,
      productCategory: candidate.segment,
      profiles,
    });

    const is100PercentGreen = safetyCheck.profile_results.every(
      (r) => r.status === "GREEN"
    );
    if (!is100PercentGreen) {
      continue;
    }

    const avoidPrefix =
      violatedNames.length > 0
        ? `Không chứa ${violatedNames.join(" & ")} — `
        : "";

    const { shopeeMallUrl, lazadaMallUrl } = buildAffiliateLinks(
      candidate.searchKeyword,
      candidate.id,
      shopeeAffiliateId,
      lazadaAffiliateId
    );

    verifiedSwaps.push({
      id: candidate.id,
      name: candidate.name,
      brand: candidate.brand,
      emoji: candidate.emoji,
      segment: candidate.segment,
      priceHint: candidate.priceHint,
      retailers: candidate.retailers,
      whySafeSummary: `${avoidPrefix}${candidate.strengthNote}`,
      beneficialHighlights: extractBeneficialIngredients(
        candidate.ingredientsText
      ).slice(0, 2),
      shopeeMallUrl,
      lazadaMallUrl,
    });
  }

  return verifiedSwaps;
}
