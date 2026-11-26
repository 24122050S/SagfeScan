import {
  MatchedSubstance,
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "../types/safescan";

/**
 * Các cụm từ an toàn dễ gây nhận diện nhầm (False-Positive Immunity):
 * - Cồn béo dưỡng ẩm lành tính (không phải cồn khô Alcohol Denat)
 * - Bơ thực vật, Sữa thực vật, Sữa rửa mặt/Sữa dưỡng (không phải sữa bò)
 */
const SAFE_FATTY_ALCOHOLS = [
  "cetearyl alcohol",
  "cetyl alcohol",
  "stearyl alcohol",
  "behenyl alcohol",
  "arachidyl alcohol",
  "myristyl alcohol",
  "lauryl alcohol",
  "brassica alcohol",
  "lanolin alcohol",
  "batyl alcohol",
];

const NON_DAIRY_PHRASES = [
  "sữa rửa mặt",
  "sữa tắm",
  "sữa dưỡng",
  "sữa chống nắng",
  "sữa tẩy trang",
  "sữa ong chúa",
  "cleansing milk",
  "body milk",
  "sun milk",
  "sữa đậu nành",
  "soy milk",
  "sữa hạnh nhân",
  "almond milk",
  "sữa yến mạch",
  "oat milk",
  "sữa dừa",
  "nước cốt dừa",
  "coconut milk",
  "sữa gạo",
  "rice milk",
  "sữa hạt",
  "sữa óc chó",
  "bơ hạt mỡ",
  "shea butter",
  "butyrospermum parkii",
  "bơ ca cao",
  "cocoa butter",
  "theobroma cacao",
  "bơ đậu phộng",
  "peanut butter",
  "quả bơ",
  "chiết xuất bơ",
  "avocado butter",
  "mango butter",
  "bơ xoài",
  "lactic acid",
  "acid lactic",
  "axit lactic",
  "sodium lactate",
  "calcium lactate",
];

/**
 * Các hoạt chất vàng / điểm cộng lành tính giúp người dùng nhận diện nhanh sản phẩm tốt.
 */
const BENEFICIAL_HIGHLIGHTS: Array<{ label: string; keywords: string[] }> = [
  {
    label: "Panthenol (Vitamin B5 phục hồi)",
    keywords: ["panthenol", "dexpanthenol", "vitamin b5"],
  },
  {
    label: "Ceramide (Củng cố hàng rào da)",
    keywords: ["ceramide np", "ceramide ap", "ceramide eop", "ceramide ns", "phytosphingosine"],
  },
  {
    label: "Rau má (Centella / Madecassoside làm dịu)",
    keywords: ["centella asiatica", "madecassoside", "asiaticoside", "chiết xuất rau má"],
  },
  {
    label: "Hyaluronic Acid (Cấp ẩm sâu)",
    keywords: ["sodium hyaluronate", "hyaluronic acid", "hydrolyzed hyaluronic acid"],
  },
  {
    label: "Niacinamide (Vitamin B3 cân bằng dầu & sáng da)",
    keywords: ["niacinamide", "nicotinamide"],
  },
  {
    label: "Zinc Oxide / Titanium Dioxide (Chống nắng vật lý lành tính)",
    keywords: ["zinc oxide", "titanium dioxide"],
  },
  {
    label: "Squalane / Glycerin (Dưỡng ẩm an toàn)",
    keywords: ["squalane", "glycerin"],
  },
  {
    label: "Azelaic Acid (Giảm mụn & thâm an toàn cho mẹ bầu)",
    keywords: ["azelaic acid"],
  },
  {
    label: "Chất xơ hòa tan FOS / GOS / Inulin (Tốt cho tiêu hóa)",
    keywords: ["inulin", "fructooligosaccharides", "galactooligosaccharides", "chất xơ hòa tan"],
  },
  {
    label: "DHA / Canxi / Vitamin D3 (Hỗ trợ phát triển)",
    keywords: ["docosahexaenoic", "cholecalciferol", "vitamin d3"],
  },
];

type TriggerGroup =
  | "PREGNANCY_RED"
  | "PREGNANCY_YELLOW"
  | "BREASTFEEDING_CAUTION"
  | "INFANT_UNDER_1_RED"
  | "YOUNG_CHILD_YELLOW"
  | "G6PD_RED"
  | "G6PD_YELLOW"
  | "ASTHMA_SULFITE_RED"
  | "HYPERTENSION_SODIUM_YELLOW"
  | "GOUT_PURINE_YELLOW"
  | "FUNGAL_ACNE_YELLOW"
  | "RETINOID_CONFLICT_RED"
  | "RETINOID_CONFLICT_YELLOW"
  | "ACID_OVERLOAD_YELLOW"
  | "BPO_CONFLICT"
  | "DAIRY_MILK"
  | "LACTOSE"
  | "PEANUT"
  | "TREE_NUTS"
  | "SHELLFISH_SEAFOOD"
  | "GLUTEN"
  | "SOY"
  | "EGG"
  | "SESAME"
  | "MSG_ADDITIVE"
  | "ARTIFICIAL_SWEETENER"
  | "DRYING_ALCOHOL"
  | "FRAGRANCE"
  | "PARABEN"
  | "ESSENTIAL_OIL"
  | "HARSH_SULFATE"
  | "REFINED_SUGAR"
  | "ARTIFICIAL_COLOR";

interface SubstanceRule {
  id: string;
  displayName: string;
  keywords: string[];
  triggers: Array<{
    group: TriggerGroup;
    severity: "RED" | "YELLOW";
    reason: string;
  }>;
}

/**
 * Từ điển Chuyên gia >220 từ khóa hoạt chất INCI, phụ gia INS/E-number & thực phẩm Việt Nam.
 */
export const OFFLINE_SUBSTANCE_RULES: SubstanceRule[] = [
  // === 1. NHÓM RETINOIDS & CHẤT CẤM THAI KỲ ===
  {
    id: "retinoids-strong",
    displayName: "Nhóm Retinoid mạnh (Tretinoin / Adapalene / Isotretinoin / Tazarotene)",
    keywords: [
      "tretinoin",
      "isotretinoin",
      "adapalene",
      "tazarotene",
      "retinoic acid",
      "trifarotene",
    ],
    triggers: [
      {
        group: "PREGNANCY_RED",
        severity: "RED",
        reason:
          "Chống chỉ định tuyệt đối cho phụ nữ mang thai vì nguy cơ gây dị tật thai nhi.",
      },
      {
        group: "BREASTFEEDING_CAUTION",
        severity: "RED",
        reason:
          "Không tự ý dùng thuốc nhóm Retinoid kê đơn khi đang cho con bú.",
      },
      {
        group: "RETINOID_CONFLICT_RED",
        severity: "RED",
        reason:
          "Trùng lặp hoạt chất Retinoid mạnh đang có trong chu trình của bạn, dễ gây bỏng rát và kích ứng nặng.",
      },
    ],
  },
  {
    id: "retinol-otc",
    displayName: "Retinol / Retinal / Dẫn xuất Vitamin A",
    keywords: [
      "retinol",
      "retinal",
      "retinaldehyde",
      "retinyl palmitate",
      "retinyl acetate",
      "retinyl propionate",
      "hydroxypinacolone retinoate",
      "granactive retinoid",
    ],
    triggers: [
      {
        group: "PREGNANCY_RED",
        severity: "RED",
        reason:
          "Các dẫn xuất Vitamin A (Retinol/Retinal/Retinyl Palmitate) được khuyến cáo ngưng hoàn toàn trong thai kỳ.",
      },
      {
        group: "BREASTFEEDING_CAUTION",
        severity: "YELLOW",
        reason:
          "Mẹ đang cho con bú nên hạn chế bôi diện rộng hoặc tham khảo ý kiến bác sĩ trước khi dùng Retinol.",
      },
      {
        group: "RETINOID_CONFLICT_RED",
        severity: "RED",
        reason:
          "Bạn đã dùng sẵn Retinoid trong chu trình; bôi chồng thêm Retinol rất dễ làm vỡ hàng rào bảo vệ da.",
      },
    ],
  },
  {
    id: "hydroquinone-arbutin",
    displayName: "Hydroquinone / Alpha-Arbutin",
    keywords: ["hydroquinone", "alpha-arbutin", "alpha arbutin", "beta-arbutin"],
    triggers: [
      {
        group: "PREGNANCY_RED",
        severity: "RED",
        reason:
          "Hydroquinone và dẫn xuất Arbutin có tỷ lệ hấp thu qua da cao, cần tránh sử dụng trong thai kỳ.",
      },
    ],
  },
  {
    id: "mercury-whitening",
    displayName: "Thủy ngân / Kim loại độc hại (Mercury / Calomel / Thimerosal)",
    keywords: ["mercury", "mercurous chloride", "calomel", "thimerosal", "thủy ngân"],
    triggers: [
      {
        group: "PREGNANCY_RED",
        severity: "RED",
        reason: "Chất cấm cực độc đối với hệ thần kinh và thai nhi.",
      },
    ],
  },
  {
    id: "salicylic-bha",
    displayName: "Salicylic Acid (BHA) / Betaine Salicylate",
    keywords: [
      "salicylic acid",
      "axit salicylic",
      "acid salicylic",
      "capryloyl salicylic acid",
      "betaine salicylate",
      "willow bark extract",
    ],
    triggers: [
      {
        group: "PREGNANCY_YELLOW",
        severity: "YELLOW",
        reason:
          "Mẹ bầu cần tránh BHA nồng độ cao (>= 2%) hoặc peel da; sản phẩm rửa trôi nồng độ thấp cần hỏi bác sĩ.",
      },
      {
        group: "RETINOID_CONFLICT_YELLOW",
        severity: "YELLOW",
        reason:
          "Dùng chung buổi với Retinoid dễ gây khô bong tróc mạnh — nên tách khác buổi hoặc dùng cách ngày.",
      },
      {
        group: "ACID_OVERLOAD_YELLOW",
        severity: "YELLOW",
        reason:
          "Cần lưu ý tần suất để tránh quá tải tẩy tế bào chết với BHA/AHA bạn đang dùng.",
      },
    ],
  },
  {
    id: "aha-acids",
    displayName: "AHA / PHA (Glycolic / Mandelic / Tartaric / Gluconolactone)",
    keywords: [
      "glycolic acid",
      "mandelic acid",
      "tartaric acid",
      "malic acid",
      "gluconolactone",
      "lactobionic acid",
    ],
    triggers: [
      {
        group: "RETINOID_CONFLICT_YELLOW",
        severity: "YELLOW",
        reason:
          "Không nên bôi chồng AHA ngay cùng buổi tối với Tretinoin/Retinol để tránh châm chích, đỏ rát.",
      },
      {
        group: "ACID_OVERLOAD_YELLOW",
        severity: "YELLOW",
        reason:
          "Chứa acid tẩy tế bào chết — nên dùng luân phiên ngày để bảo vệ màng ẩm của da.",
      },
    ],
  },
  {
    id: "benzoyl-peroxide",
    displayName: "Benzoyl Peroxide",
    keywords: ["benzoyl peroxide"],
    triggers: [
      {
        group: "PREGNANCY_YELLOW",
        severity: "YELLOW",
        reason: "Chỉ dùng chấm mụn diện hẹp khi có tư vấn của bác sĩ trong thai kỳ.",
      },
      {
        group: "RETINOID_CONFLICT_RED",
        severity: "RED",
        reason:
          "Benzoyl Peroxide làm oxy hóa mất tác dụng của Tretinoin/Retinol và gây kích ứng mạnh nếu bôi cùng lúc.",
      },
    ],
  },
  {
    id: "pure-vitamin-c",
    displayName: "Vitamin C thuần (L-Ascorbic Acid)",
    keywords: ["ascorbic acid", "l-ascorbic acid"],
    triggers: [
      {
        group: "RETINOID_CONFLICT_YELLOW",
        severity: "YELLOW",
        reason:
          "Vitamin C dạng Acid (pH thấp) nên ưu tiên bôi buổi sáng, tách khỏi buổi tối dùng Retinoid.",
      },
      {
        group: "BPO_CONFLICT",
        severity: "RED",
        reason:
          "Benzoyl Peroxide đang dùng sẽ oxy hóa làm hỏng hoàn toàn Vitamin C thuần nếu bôi cùng buổi.",
      },
    ],
  },
  {
    id: "chemical-sunscreen-pregnancy",
    displayName: "Màng lọc chống nắng hóa học Oxybenzone / Octinoxate",
    keywords: [
      "oxybenzone",
      "benzophenone-3",
      "octinoxate",
      "ethylhexyl methoxycinnamate",
      "octocrylene",
      "homosalate",
    ],
    triggers: [
      {
        group: "PREGNANCY_YELLOW",
        severity: "YELLOW",
        reason:
          "Oxybenzone/Octinoxate có nguy cơ ảnh hưởng nội tiết; mẹ bầu nên ưu tiên kem chống nắng vật lý (Zinc Oxide, Titanium Dioxide).",
      },
    ],
  },
  {
    id: "formaldehyde-releasers",
    displayName: "Chất bảo quản giải phóng Formaldehyde / Toluene / Phthalates",
    keywords: [
      "formaldehyde",
      "dmdm hydantoin",
      "quaternium-15",
      "imidazolidinyl urea",
      "diazolidinyl urea",
      "bronopol",
      "toluene",
      "dibutyl phthalate",
      "triclosan",
    ],
    triggers: [
      {
        group: "PREGNANCY_RED",
        severity: "RED",
        reason:
          "Nhóm hóa chất bảo quản/dung môi độc hại cần tránh tuyệt đối cho mẹ bầu và trẻ nhỏ.",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason: "Hóa chất bảo quản mạnh không an toàn cho trẻ sơ sinh và trẻ nhỏ.",
      },
    ],
  },
  {
    id: "caffeine-stimulants",
    displayName: "Caffeine / Guarana / Taurine (Chất kích thích tỉnh táo)",
    keywords: ["caffeine", "cafein", "guarana", "taurine", "yerba mate"],
    triggers: [
      {
        group: "PREGNANCY_YELLOW",
        severity: "YELLOW",
        reason:
          "Mẹ bầu cần giới hạn tổng lượng Caffeine dưới 200mg/ngày (tránh nước tăng lực chứa Taurine/Guarana).",
      },
      {
        group: "BREASTFEEDING_CAUTION",
        severity: "YELLOW",
        reason:
          "Caffeine đi qua sữa mẹ có thể làm bé khó ngủ, quấy khóc nếu mẹ dùng nhiều.",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason: "Trẻ dưới 1 tuổi và trẻ nhỏ tuyệt đối không dùng sản phẩm chứa Caffeine/Taurine.",
      },
      {
        group: "YOUNG_CHILD_YELLOW",
        severity: "RED",
        reason: "Caffeine và chất kích thích không phù hợp cho hệ thần kinh của trẻ nhỏ.",
      },
    ],
  },
  {
    id: "alcohol-beverage-pregnancy",
    displayName: "Đồ uống có cồn / Rượu / Bia",
    keywords: ["rượu vang", "rượu gạo", "cồn thực phẩm", "bia lên men", "liqueur"],
    triggers: [
      {
        group: "PREGNANCY_RED",
        severity: "RED",
        reason: "Đồ uống/thực phẩm chứa cồn không an toàn cho thai kỳ và mẹ cho con bú.",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason: "Tuyệt đối cấm cho trẻ nhỏ.",
      },
      {
        group: "GOUT_PURINE_YELLOW",
        severity: "RED",
        reason: "Bia rượu làm giảm đào thải Acid Uric thận, dễ gây khởi phát cơn Gout cấp.",
      },
    ],
  },

  // === 2. AN TOÀN TRẺ SƠ SINH (<1 TUỔI) & THIẾU MEN G6PD ===
  {
    id: "honey-infant-botulism",
    displayName: "Mật ong (Honey / Mel)",
    keywords: ["mật ong", "honey", "mel extract"],
    triggers: [
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason:
          "CẢNH BÁO ĐỎ: Trẻ dưới 12 tháng tuổi TUYỆT ĐỐI KHÔNG dùng mật ong (kể cả nấu chín trong bánh) vì nguy cơ ngộ độc khuẩn Clostridium botulinum nguy hiểm tính mạng!",
      },
    ],
  },
  {
    id: "g6pd-fava-menthol-camphor",
    displayName: "Đậu tằm / Long não / Menthol nồng độ cao (Chống chỉ định thiếu men G6PD)",
    keywords: [
      "đậu tằm",
      "fava bean",
      "vicia faba",
      "broad bean",
      "camphor",
      "long não",
      "menthol",
      "bạc hà cay",
      "methylene blue",
      "naphthalene",
    ],
    triggers: [
      {
        group: "G6PD_RED",
        severity: "RED",
        reason:
          "CHỐNG CHỈ ĐỊNH G6PD: Đậu tằm, Long não (Camphor) và Menthol có nguy cơ gây tan máu cấp ở người/trẻ thiếu men G6PD!",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason:
          "Long não (Camphor) và Menthol nồng độ cao có thể gây ức chế hô hấp, co giật ở trẻ dưới 1 tuổi.",
      },
    ],
  },

  // === 3. PHỤ GIA THỰC PHẨM MÃ INS / E-NUMBER PHỔ BIẾN TẠI VIỆT NAM ===
  {
    id: "msg-flavor-enhancers",
    displayName: "Bột ngọt / Chất điều vị (MSG / INS 621 / INS 627 / INS 631)",
    keywords: [
      "monosodium glutamate",
      "bột ngọt",
      "mì chính",
      "chất điều vị (621)",
      "chất điều vị 621",
      "ins 621",
      "e621",
      "ins 627",
      "ins 631",
      "disodium guanylate",
      "disodium inosinate",
    ],
    triggers: [
      {
        group: "MSG_ADDITIVE",
        severity: "RED",
        reason:
          "Chứa bột ngọt / chất điều vị (INS 621/627/631) nằm trong danh sách dị ứng hoặc kiêng kỵ của bạn.",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason:
          "Không khuyến nghị dùng thực phẩm chứa chất điều vị/bột ngọt cho trẻ dưới 1 tuổi.",
      },
      {
        group: "YOUNG_CHILD_YELLOW",
        severity: "YELLOW",
        reason:
          "Nên hạn chế thực phẩm nhiều chất điều vị nhân tạo (621, 627, 631) đối với trẻ nhỏ dưới 3 tuổi.",
      },
      {
        group: "HYPERTENSION_SODIUM_YELLOW",
        severity: "YELLOW",
        reason: "Monosodium Glutamate đóng góp thêm lượng Natri ẩn cho người ăn nhạt/cao huyết áp.",
      },
    ],
  },
  {
    id: "sulfites-asthma",
    displayName: "Chất bảo quản nhóm Sulfite (INS 220–228 / Sulfur Dioxide / Metabisulfite)",
    keywords: [
      "sulfur dioxide",
      "sulphur dioxide",
      "sodium metabisulfite",
      "potassium metabisulfite",
      "sodium sulfite",
      "sodium bisulfite",
      "ins 220",
      "ins 221",
      "ins 222",
      "ins 223",
      "ins 224",
      "e220",
      "e223",
    ],
    triggers: [
      {
        group: "ASTHMA_SULFITE_RED",
        severity: "RED",
        reason:
          "CẢNH BÁO HEN SUYỄN: Phụ gia nhóm Sulfite (INS 220–228) rất dễ kích hoạt cơn co thắt phế quản, khó thở ở người mắc bệnh hen suyễn!",
      },
      {
        group: "G6PD_YELLOW",
        severity: "YELLOW",
        reason: "Người thiếu men G6PD nên hạn chế thực phẩm chứa nhiều chất bảo quản Sulfite.",
      },
    ],
  },
  {
    id: "nitrites-processed-meat",
    displayName: "Muối Nitrit / Nitrat bảo quản thịt chế biến (INS 249–252)",
    keywords: [
      "sodium nitrite",
      "potassium nitrite",
      "sodium nitrate",
      "natri nitrit",
      "ins 249",
      "ins 250",
      "ins 251",
      "ins 252",
      "e250",
    ],
    triggers: [
      {
        group: "PREGNANCY_YELLOW",
        severity: "YELLOW",
        reason:
          "Mẹ bầu nên hạn chế ăn nhiều thịt nguội/xúc xích chứa muối bảo quản Nitrit (INS 250).",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason:
          "Trẻ dưới 1 tuổi không nên ăn thực phẩm chứa Nitrit/Nitrat vì nguy cơ Methemoglobin máu.",
      },
      {
        group: "YOUNG_CHILD_YELLOW",
        severity: "YELLOW",
        reason: "Hạn chế thực phẩm chế biến sẵn chứa muối Nitrit (INS 250) cho trẻ nhỏ.",
      },
      {
        group: "G6PD_RED",
        severity: "RED",
        reason: "Nitrit có nguy cơ gây oxy hóa hồng cầu ở trẻ/người thiếu men G6PD.",
      },
    ],
  },
  {
    id: "artificial-sweeteners",
    displayName: "Chất tạo ngọt nhân tạo (Aspartame INS 951 / Sucralose 955 / Acesulfame K 950)",
    keywords: [
      "aspartame",
      "ins 951",
      "e951",
      "acesulfame",
      "ins 950",
      "e950",
      "sucralose",
      "ins 955",
      "e955",
      "saccharin",
      "ins 954",
      "cyclamate",
      "ins 952",
    ],
    triggers: [
      {
        group: "ARTIFICIAL_SWEETENER",
        severity: "RED",
        reason: "Chứa đường hóa học / chất tạo ngọt nhân tạo nằm trong danh sách tránh của bạn.",
      },
      {
        group: "PREGNANCY_YELLOW",
        severity: "YELLOW",
        reason:
          "Mẹ bầu nên tránh Saccharin/Cyclamate và dùng hạn chế các chất tạo ngọt nhân tạo khác.",
      },
      {
        group: "YOUNG_CHILD_YELLOW",
        severity: "YELLOW",
        reason: "Không khuyến khích dùng đồ uống chứa chất tạo ngọt nhân tạo cho trẻ nhỏ.",
      },
    ],
  },

  // === 4. BỆNH LÝ CHUYỂN HÓA: CAO HUYẾT ÁP (MUỐI) & GOUT & MỤN NẤM ===
  {
    id: "high-sodium-salt",
    displayName: "Muối ăn / Natri hàm lượng cao (Salt / Nước mắm / Sodium Chloride)",
    keywords: [
      "muối ăn",
      "muối i-ốt",
      "muối tinh",
      "nước mắm",
      "nước tương",
      "xì dầu",
      "bột canh",
      "sodium chloride",
      "disodium phosphate",
      "sodium tripolyphosphate",
      "ins 451",
    ],
    triggers: [
      {
        group: "HYPERTENSION_SODIUM_YELLOW",
        severity: "YELLOW",
        reason:
          "Chứa muối/hợp chất Natri — người cao huyết áp hoặc ăn nhạt cần kiểm tra hàm lượng Sodium trên bảng dinh dưỡng (< 400mg/khẩu phần).",
      },
      {
        group: "INFANT_UNDER_1_RED",
        severity: "RED",
        reason:
          "Thận của trẻ dưới 1 tuổi còn non nớt, tuyệt đối không nêm thêm muối/nước mắm vào đồ ăn dặm của bé.",
      },
    ],
  },
  {
    id: "gout-purine-fructose",
    displayName: "Chiết xuất nấm men / Siro Fructose cao / Nội tạng (Tăng Acid Uric - Gout)",
    keywords: [
      "chiết xuất nấm men",
      "yeast extract",
      "high fructose corn syrup",
      "hfcs",
      "siro ngô fructose",
      "gan heo",
      "nội tạng",
      "cá cơm",
      "anchovy",
    ],
    triggers: [
      {
        group: "GOUT_PURINE_YELLOW",
        severity: "YELLOW",
        reason:
          "Chứa nhân Purine hoặc Fructose công nghiệp dễ làm tăng nồng độ Acid Uric máu ở người bệnh Gout.",
      },
    ],
  },
  {
    id: "fungal-acne-triggers",
    displayName: "Este & Dầu béo nuôi nấm Malassezia (Isopropyl Myristate / Polysorbate / Dầu dừa)",
    keywords: [
      "isopropyl myristate",
      "isopropyl palmitate",
      "ethylhexyl palmitate",
      "myristyl myristate",
      "cocos nucifera oil",
      "dầu dừa",
      "polysorbate 20",
      "polysorbate 60",
      "polysorbate 80",
      "peg-40 hydrogenated castor oil",
      "galactomyces",
    ],
    triggers: [
      {
        group: "FUNGAL_ACNE_YELLOW",
        severity: "YELLOW",
        reason:
          "Các axit béo/este chuỗi C11–C24 và Polysorbate dễ làm bùng phát mụn nấm Malassezia và gây bít tắc lỗ chân lông.",
      },
    ],
  },

  // === 5. DỊ ỨNG THỰC PHẨM PHỔ BIẾN ===
  {
    id: "cow-milk-proteins",
    displayName: "Đạm sữa bò (Whey / Casein / Sữa bột / Phô mai)",
    keywords: [
      "whey",
      "đạm whey",
      "casein",
      "caseinate",
      "sodium caseinate",
      "calcium caseinate",
      "milk powder",
      "skim milk",
      "skimmed milk",
      "whole milk",
      "sữa bột",
      "sữa bò",
      "sữa tươi",
      "sữa đặc",
      "đạm sữa",
      "lactalbumin",
      "lactoglobulin",
      "lactoferrin",
      "milk protein",
      "milk solids",
      "milk fat",
      "butterfat",
      "anhydrous milk fat",
      "bơ lạt",
      "bơ sữa",
      "phô mai",
      "cheese",
      "kem sữa",
      "sữa chua",
      "yogurt",
      "ghee",
    ],
    triggers: [
      {
        group: "DAIRY_MILK",
        severity: "RED",
        reason:
          "Chứa trực tiếp đạm sữa bò / chế phẩm từ sữa — nguy cơ gây phản ứng dị ứng cho hồ sơ dị ứng đạm sữa bò.",
      },
      {
        group: "LACTOSE",
        severity: "RED",
        reason:
          "Chế phẩm từ sữa bò thường chứa đường Lactose gây đầy bụng, tiêu chảy cho người bất dung nạp Lactose.",
      },
    ],
  },
  {
    id: "lactose-sugar",
    displayName: "Đường sữa Lactose",
    keywords: ["lactose", "đường sữa"],
    triggers: [
      {
        group: "LACTOSE",
        severity: "RED",
        reason: "Chứa trực tiếp đường Lactose — không phù hợp cho người bất dung nạp Lactose.",
      },
      {
        group: "DAIRY_MILK",
        severity: "YELLOW",
        reason:
          "Lactose chiết xuất từ sữa bò, có thể lẫn vết đạm sữa gây phản ứng trên cơ địa dị ứng nhạy cảm.",
      },
    ],
  },
  {
    id: "peanuts",
    displayName: "Đậu phộng / Lạc (Peanuts / Arachis Hypogaea)",
    keywords: [
      "peanut",
      "peanuts",
      "đậu phộng",
      "bơ đậu phộng",
      "dầu phộng",
      "dầu lạc",
      "hạt lạc",
      "arachis hypogaea",
    ],
    triggers: [
      {
        group: "PEANUT",
        severity: "RED",
        reason:
          "Chứa đậu phộng (lạc) — tác nhân có nguy cơ gây dị ứng và sốc phản vệ cao.",
      },
    ],
  },
  {
    id: "tree-nuts",
    displayName: "Các loại hạt cây (Hạnh nhân, Óc chó, Hạt điều, Mắc ca, Hạt phỉ...)",
    keywords: [
      "almond",
      "hạnh nhân",
      "prunus amygdalus dulcis",
      "walnut",
      "óc chó",
      "juglans regia",
      "cashew",
      "hạt điều",
      "anacardium occidentale",
      "macadamia",
      "mắc ca",
      "hazelnut",
      "hạt phỉ",
      "corylus avellana",
      "pistachio",
      "hạt dẻ cười",
      "pecan",
      "hồ đào",
      "brazil nut",
      "tree nut",
      "chestnut",
    ],
    triggers: [
      {
        group: "TREE_NUTS",
        severity: "RED",
        reason:
          "Chứa thành phần/dầu chiết xuất từ nhóm hạt cây (Tree Nuts) trùng với danh sách dị ứng của bạn.",
      },
    ],
  },
  {
    id: "shellfish-seafood",
    displayName: "Hải sản & Giáp xác (Tôm, Cua, Mực, Hàu, Chitosan, Glucosamine)",
    keywords: [
      "shrimp",
      "prawn",
      "tôm",
      "crab",
      "thịt cua",
      "gạch cua",
      "lobster",
      "shellfish",
      "crustacean",
      "giáp xác",
      "krill",
      "nhuyễn thể",
      "mực",
      "squid",
      "hàu",
      "oyster",
      "nghêu",
      "sò điệp",
      "scallop",
      "chitosan",
      "glucosamine",
      "surimi",
    ],
    triggers: [
      {
        group: "SHELLFISH_SEAFOOD",
        severity: "RED",
        reason:
          "Chứa thành phần hoặc dẫn xuất từ hải sản/giáp xác — nguy hiểm cho người dị ứng hải sản.",
      },
      {
        group: "GOUT_PURINE_YELLOW",
        severity: "YELLOW",
        reason: "Hải sản/giáp xác giàu nhân Purine, người bệnh Gout nên hạn chế ăn nhiều.",
      },
    ],
  },
  {
    id: "gluten-wheat",
    displayName: "Gluten / Lúa mì / Mạch nha (Wheat / Barley / Malt)",
    keywords: [
      "gluten",
      "wheat",
      "bột mì",
      "lúa mì",
      "triticum vulgare",
      "hydrolyzed wheat protein",
      "barley",
      "lúa mạch",
      "mạch nha",
      "malt extract",
      "rye",
      "semolina",
      "spelt",
    ],
    triggers: [
      {
        group: "GLUTEN",
        severity: "RED",
        reason:
          "Chứa Gluten từ lúa mì/lúa mạch — không an toàn cho người dị ứng hoặc bất dung nạp Gluten.",
      },
    ],
  },
  {
    id: "soy",
    displayName: "Đậu nành (Soy / Glycine Soja / Soy Lecithin / INS 322)",
    keywords: [
      "soybean",
      "soy protein",
      "soy lecithin",
      "lecithin đậu nành",
      "đậu nành",
      "glycine soja",
      "tofu",
      "edamame",
    ],
    triggers: [
      {
        group: "SOY",
        severity: "RED",
        reason: "Chứa thành phần từ đậu nành trùng với mục dị ứng trong hồ sơ.",
      },
      {
        group: "G6PD_YELLOW",
        severity: "YELLOW",
        reason:
          "Một số hướng dẫn sàng lọc khuyên trẻ thiếu men G6PD hạn chế ăn quá nhiều chế phẩm đậu nành đậm đặc.",
      },
    ],
  },
  {
    id: "egg",
    displayName: "Trứng (Egg / Albumin / Lysozyme)",
    keywords: [
      "egg white",
      "egg yolk",
      "whole egg",
      "bột trứng",
      "lòng trắng trứng",
      "lòng đỏ trứng",
      "albumin",
      "ovalbumin",
      "ovomucoid",
      "lysozyme",
      "mayonnaise",
    ],
    triggers: [
      {
        group: "EGG",
        severity: "RED",
        reason: "Chứa protein từ trứng trùng với mục dị ứng của hồ sơ.",
      },
    ],
  },
  {
    id: "sesame",
    displayName: "Hạt mè / Vừng (Sesame / Tahini / Sesamum Indicum)",
    keywords: ["sesame", "sesamum indicum", "dầu mè", "hạt mè", "hạt vừng", "tahini"],
    triggers: [
      {
        group: "SESAME",
        severity: "RED",
        reason: "Chứa hạt mè/vừng hoặc dầu mè trùng với danh sách dị ứng của bạn.",
      },
    ],
  },

  // === 6. MỸ PHẨM NHẠY CẢM: CỒN KHÔ, HƯƠNG LIỆU, PARABEN, TINH DẦU, SLS ===
  {
    id: "drying-alcohol",
    displayName: "Cồn khô (Alcohol Denat. / SD Alcohol / Isopropyl Alcohol)",
    keywords: [
      "alcohol denat",
      "denatured alcohol",
      "sd alcohol",
      "isopropyl alcohol",
      "ethanol",
    ],
    triggers: [
      {
        group: "DRYING_ALCOHOL",
        severity: "RED",
        reason:
          "Trùng khớp trực tiếp với danh sách dị ứng/kiêng kỵ Cồn khô trong hồ sơ (đã loại trừ các loại cồn béo dưỡng ẩm lành tính).",
      },
    ],
  },
  {
    id: "fragrance-allergens",
    displayName: "Hương liệu & Phân tử mùi hương dễ kích ứng (Parfum / Linalool / Limonene)",
    keywords: [
      "fragrance",
      "parfum",
      "hương liệu",
      "hương tổng hợp",
      "linalool",
      "limonene",
      "citronellol",
      "geraniol",
      "citral",
      "eugenol",
      "coumarin",
      "hexyl cinnamal",
      "benzyl salicylate",
    ],
    triggers: [
      {
        group: "FRAGRANCE",
        severity: "RED",
        reason:
          "Chứa hương liệu hoặc hợp chất tạo mùi dễ kích ứng trùng với danh sách tránh của bạn.",
      },
    ],
  },
  {
    id: "parabens",
    displayName: "Nhóm chất bảo quản Paraben (Methyl/Propyl/Butylparaben)",
    keywords: [
      "methylparaben",
      "propylparaben",
      "butylparaben",
      "ethylparaben",
      "isobutylparaben",
    ],
    triggers: [
      {
        group: "PARABEN",
        severity: "RED",
        reason: "Chứa chất bảo quản nhóm Paraben nằm trong danh sách tránh của bạn.",
      },
    ],
  },
  {
    id: "essential-oils",
    displayName: "Tinh dầu dễ bay hơi gây kích ứng (Lavender, Tea Tree, Bergamot, Peppermint...)",
    keywords: [
      "essential oil",
      "lavandula angustifolia oil",
      "lavender oil",
      "melaleuca alternifolia",
      "tea tree oil",
      "bergamot oil",
      "peppermint oil",
      "mentha piperita oil",
      "eucalyptus globulus leaf oil",
      "rosemary leaf oil",
      "rosmarinus officinalis leaf oil",
    ],
    triggers: [
      {
        group: "ESSENTIAL_OIL",
        severity: "RED",
        reason:
          "Chứa tinh dầu tự nhiên dễ bay hơi gây kích ứng đối với hồ sơ kiêng tinh dầu.",
      },
    ],
  },
  {
    id: "harsh-sulfates",
    displayName: "Chất tẩy rửa mạnh Sodium Lauryl Sulfate (SLS)",
    keywords: ["sodium lauryl sulfate", "ammonium lauryl sulfate"],
    triggers: [
      {
        group: "HARSH_SULFATE",
        severity: "YELLOW",
        reason:
          "Chất hoạt động bề mặt SLS có tính tẩy mạnh, dễ làm khô căng nền da nhạy cảm hoặc viêm da cơ địa.",
      },
    ],
  },

  // === 7. ĐƯỜNG TINH LUYỆN & PHẨM MÀU NHÂN TẠO ===
  {
    id: "refined-sugars",
    displayName: "Đường tinh luyện / Syrup ngô cao phân tử (HFCS / Maltodextrin)",
    keywords: [
      "high fructose corn syrup",
      "hfcs",
      "syrup ngô",
      "siro ngô",
      "sucrose",
      "đường mía",
      "đường kính",
      "đường tinh luyện",
      "glucose syrup",
      "maltodextrin",
    ],
    triggers: [
      {
        group: "REFINED_SUGAR",
        severity: "YELLOW",
        reason:
          "Chứa đường tinh luyện hoặc Maltodextrin làm tăng đường huyết nhanh — cần lưu ý với chế độ kiêng đường.",
      },
    ],
  },
  {
    id: "artificial-colors",
    displayName: "Phẩm màu tổng hợp nhân tạo (Tartrazine INS 102 / Sunset Yellow INS 110 / Red 40)",
    keywords: [
      "tartrazine",
      "ins 102",
      "e102",
      "yellow 5",
      "sunset yellow",
      "ins 110",
      "e110",
      "yellow 6",
      "allura red",
      "ins 129",
      "e129",
      "red 40",
      "ponceau 4r",
      "ins 124",
      "e124",
      "brilliant blue",
      "ins 133",
      "e133",
      "màu thực phẩm tổng hợp",
    ],
    triggers: [
      {
        group: "ARTIFICIAL_COLOR",
        severity: "RED",
        reason:
          "Chứa phẩm màu tổng hợp nhân tạo nằm trong danh sách tránh của hồ sơ.",
      },
      {
        group: "YOUNG_CHILD_YELLOW",
        severity: "YELLOW",
        reason:
          "Phẩm màu nhân tạo (như E102, E110, E129) nên hạn chế cho trẻ nhỏ để tránh kích thích hiếu động.",
      },
    ],
  },
];

function includesAny(text: string, words: string[]): boolean {
  const lower = text.toLowerCase();
  return words.some((w) => lower.includes(w.toLowerCase()));
}

export function extractBeneficialIngredients(rawText: string): string[] {
  const lower = (rawText || "").toLowerCase();
  if (!lower) return [];
  const found: string[] = [];
  for (const item of BENEFICIAL_HIGHLIGHTS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      found.push(item.label);
    }
  }
  return found.slice(0, 6);
}

function detectActiveTriggerGroups(
  profile: UserProfile
): Map<TriggerGroup, "RED" | "YELLOW" | "DEFAULT"> {
  const joined = [
    ...profile.conditions,
    ...profile.active_ingredients,
    ...profile.allergies,
  ]
    .join(" | ")
    .toLowerCase();

  const allergiesOnly = profile.allergies.join(" | ").toLowerCase();
  const groups = new Map<TriggerGroup, "RED" | "YELLOW" | "DEFAULT">();

  if (includesAny(joined, ["thai", "bầu", "pregnant"])) {
    groups.set("PREGNANCY_RED", "RED");
    groups.set("PREGNANCY_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["cho con bú", "breastfeed"])) {
    groups.set("BREASTFEEDING_CAUTION", "DEFAULT");
  }
  if (includesAny(joined, ["dưới 1 tuổi", "dưới 12 tháng", "sơ sinh", "ăn dặm"])) {
    groups.set("INFANT_UNDER_1_RED", "RED");
    groups.set("YOUNG_CHILD_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["dưới 3 tuổi", "1 - 3 tuổi", "trẻ nhỏ"])) {
    groups.set("YOUNG_CHILD_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["g6pd"])) {
    groups.set("G6PD_RED", "RED");
    groups.set("G6PD_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["hen suyễn", "asthma", "sulfite"])) {
    groups.set("ASTHMA_SULFITE_RED", "RED");
  }
  if (includesAny(joined, ["cao huyết áp", "ăn nhạt", "kiêng muối", "thận"])) {
    groups.set("HYPERTENSION_SODIUM_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["gout", "gút", "acid uric"])) {
    groups.set("GOUT_PURINE_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["mụn nấm", "malassezia", "mụn ẩn"])) {
    groups.set("FUNGAL_ACNE_YELLOW", "YELLOW");
  }

  if (
    includesAny(joined, [
      "tretinoin",
      "retinol",
      "adapalene",
      "differin",
      "retinal",
    ])
  ) {
    groups.set("RETINOID_CONFLICT_RED", "RED");
    groups.set("RETINOID_CONFLICT_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["bha", "aha", "salicylic", "glycolic"])) {
    groups.set("ACID_OVERLOAD_YELLOW", "YELLOW");
  }
  if (includesAny(joined, ["benzoyl peroxide"])) {
    groups.set("BPO_CONFLICT", "RED");
  }

  if (
    includesAny(joined, [
      "sữa bò",
      "whey",
      "casein",
      "milk powder",
      "milk protein",
      "đạm sữa",
    ])
  ) {
    groups.set("DAIRY_MILK", "RED");
  }
  if (includesAny(joined, ["lactose"])) {
    groups.set("LACTOSE", "RED");
  }
  if (includesAny(joined, ["đậu phộng", "peanut", "dị ứng lạc"])) {
    groups.set("PEANUT", "RED");
  }
  if (
    includesAny(joined, [
      "dị ứng hạt",
      "hạt cây",
      "tree nut",
      "hạnh nhân",
      "óc chó",
      "hạt điều",
      "mắc ca",
    ])
  ) {
    groups.set("TREE_NUTS", "RED");
  }
  if (
    includesAny(joined, [
      "hải sản",
      "giáp xác",
      "tôm",
      "cua",
      "shellfish",
      "seafood",
    ])
  ) {
    groups.set("SHELLFISH_SEAFOOD", "RED");
  }
  if (includesAny(joined, ["gluten", "lúa mì", "bột mì", "celiac"])) {
    groups.set("GLUTEN", "RED");
  }
  if (includesAny(joined, ["đậu nành", "soy"])) {
    groups.set("SOY", "RED");
  }
  if (includesAny(joined, ["trứng", "egg", "albumin"])) {
    groups.set("EGG", "RED");
  }
  if (includesAny(joined, ["mè", "vừng", "sesame"])) {
    groups.set("SESAME", "RED");
  }
  if (includesAny(joined, ["bột ngọt", "mì chính", "msg", "621"])) {
    groups.set("MSG_ADDITIVE", "RED");
  }
  if (includesAny(joined, ["tạo ngọt nhân tạo", "đường hóa học", "aspartame"])) {
    groups.set("ARTIFICIAL_SWEETENER", "RED");
  }

  const isSensitiveSkin = includesAny(joined, [
    "nhạy cảm",
    "kích ứng",
    "hàng rào",
    "chàm",
    "viêm da",
  ]);

  if (includesAny(allergiesOnly, ["cồn khô", "alcohol denat"])) {
    groups.set("DRYING_ALCOHOL", "RED");
  } else if (isSensitiveSkin) {
    groups.set("DRYING_ALCOHOL", "YELLOW");
  }

  if (includesAny(allergiesOnly, ["hương liệu", "fragrance", "parfum"])) {
    groups.set("FRAGRANCE", "RED");
  } else if (isSensitiveSkin) {
    groups.set("FRAGRANCE", "YELLOW");
  }

  if (includesAny(joined, ["paraben"])) {
    groups.set("PARABEN", "RED");
  }
  if (includesAny(allergiesOnly, ["tinh dầu", "essential oil"])) {
    groups.set("ESSENTIAL_OIL", "RED");
  } else if (isSensitiveSkin) {
    groups.set("ESSENTIAL_OIL", "YELLOW");
  }

  if (isSensitiveSkin) {
    groups.set("HARSH_SULFATE", "YELLOW");
  }
  if (includesAny(joined, ["kiêng đường", "tiểu đường"])) {
    groups.set("REFINED_SUGAR", "YELLOW");
  }
  if (includesAny(joined, ["màu thực phẩm", "phẩm màu"])) {
    groups.set("ARTIFICIAL_COLOR", "RED");
  }

  return groups;
}

function splitIngredientsText(rawText: string): string[] {
  const cleaned = rawText
    .replace(/^(thành phần|ingredients|composition)\s*[:：-]?\s*/i, "")
    .trim();

  const parts = cleaned
    .split(/[,;•\n|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  return parts.slice(0, 35);
}

/**
 * Phân tích bảng thành phần 100% Offline trên điện thoại (< 20ms, >220 từ khóa & mã INS).
 */
export function analyzeIngredientsOffline({
  rawIngredientsText,
  productName = "Sản phẩm kiểm tra bảng thành phần",
  productCategory = "Phân tích từ điển Offline",
  profiles,
  extraAllergenTags = [],
}: {
  rawIngredientsText: string;
  productName?: string;
  productCategory?: string;
  profiles: UserProfile[];
  extraAllergenTags?: string[];
}): ScanAnalysisResponse {
  const startedAt = Date.now();
  const trimmed = (rawIngredientsText || "").trim();

  if (trimmed.length < 3 && extraAllergenTags.length === 0) {
    return {
      is_readable: false,
      unreadable_reason:
        "Nội dung bảng thành phần quá ngắn hoặc trống. Vui lòng dán danh sách thành phần (Ingredients) để hệ thống đối chiếu.",
      product_name: "",
      product_category: "",
      detected_ingredients: [],
      profile_results: [],
      mode: "offline",
    };
  }

  const combinedSource = `${trimmed} | ${extraAllergenTags.join(" , ")}`;
  let maskedForAlcohol = combinedSource.toLowerCase();
  for (const safeAlc of SAFE_FATTY_ALCOHOLS) {
    maskedForAlcohol = maskedForAlcohol
      .split(safeAlc)
      .join(" [safe_fatty_alc] ");
  }

  let maskedForDairy = combinedSource.toLowerCase();
  for (const nonDairy of NON_DAIRY_PHRASES) {
    maskedForDairy = maskedForDairy.split(nonDairy).join(" [safe_non_dairy] ");
  }

  const baseLower = combinedSource.toLowerCase();
  const detected_ingredients = splitIngredientsText(trimmed);
  const beneficial_ingredients = extractBeneficialIngredients(trimmed);

  const profile_results: ProfileScanResult[] = profiles.map((profile) => {
    const activeGroups = detectActiveTriggerGroups(profile);
    const matched: MatchedSubstance[] = [];

    for (const rule of OFFLINE_SUBSTANCE_RULES) {
      const searchTarget =
        rule.id === "drying-alcohol"
          ? maskedForAlcohol
          : rule.id === "cow-milk-proteins" || rule.id === "lactose-sugar"
          ? maskedForDairy
          : baseLower;

      const foundKeyword = rule.keywords.find((kw) =>
        searchTarget.includes(kw.toLowerCase())
      );
      if (!foundKeyword) continue;

      for (const trig of rule.triggers) {
        const userGroupLevel = activeGroups.get(trig.group);
        if (!userGroupLevel) continue;

        const finalSeverity: "RED" | "YELLOW" =
          userGroupLevel === "YELLOW" && trig.severity === "RED"
            ? "YELLOW"
            : trig.severity;

        if (!matched.some((m) => m.name === rule.displayName)) {
          matched.push({
            name: rule.displayName,
            severity: finalSeverity,
            reason: trig.reason,
          });
        }
      }
    }

    // Kiểm tra từ khóa dị ứng tự do người dùng nhập riêng
    for (const customAllergy of profile.allergies) {
      const cleanCustom = customAllergy.trim();
      if (cleanCustom.length < 3) continue;
      if (cleanCustom.includes("(") || cleanCustom.includes("/")) continue;

      if (
        maskedForAlcohol.includes(cleanCustom.toLowerCase()) &&
        maskedForDairy.includes(cleanCustom.toLowerCase())
      ) {
        const alreadyListed = matched.some((m) =>
          m.name.toLowerCase().includes(cleanCustom.toLowerCase())
        );
        if (!alreadyListed) {
          matched.push({
            name: cleanCustom,
            severity: "RED",
            reason: `Trùng khớp trực tiếp với mục dị ứng "${cleanCustom}" bạn đã thiết lập trong hồ sơ.`,
          });
        }
      }
    }

    let status: ScanStatus = "GREEN";
    if (matched.some((m) => m.severity === "RED")) {
      status = "RED";
    } else if (matched.some((m) => m.severity === "YELLOW")) {
      status = "YELLOW";
    }

    const main_reason =
      status === "RED"
        ? `Phát hiện ${
            matched.filter((m) => m.severity === "RED").length
          } nhóm thành phần xung đột trực tiếp với hồ sơ "${profile.name}".`
        : status === "YELLOW"
        ? `Có ${matched.length} thành phần cần lưu ý thận trọng cho "${profile.name}".`
        : `Không phát hiện chất vi phạm trong từ điển >200 từ khóa & mã INS đối với hồ sơ "${profile.name}".`;

    const advice =
      status === "RED"
        ? "Không nên mua/sử dụng cho thành viên này; hãy chọn dòng sản phẩm không chứa chất vi phạm."
        : status === "YELLOW"
        ? "Nên thử trên vùng nhỏ trước hoặc kiểm soát lượng dùng / giãn cách ngày."
        : "Tương thích tốt với hồ sơ hiện tại; luôn kiểm tra thêm bao bì gốc nếu có tiền sử dị ứng hiếm gặp.";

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
    product_name: productName,
    product_category: productCategory,
    detected_ingredients:
      detected_ingredients.length > 0
        ? detected_ingredients
        : extraAllergenTags,
    beneficial_ingredients,
    profile_results,
    mode: "offline",
    duration_ms: Date.now() - startedAt,
  };
}
