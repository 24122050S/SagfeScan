import {
  DuplicateActiveAlert,
  FoodDrugInteractionAlert,
  MatchedSubstance,
  MedicationAuditReport,
  MedicationItem,
  ProfileDrugContraindication,
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  ShelfItem,
  UserProfile,
} from "../types/safescan";
import { DEFAULT_GEMINI_MODEL } from "./geminiService";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_REQUEST_TIMEOUT_MS,
  fetchWithTimeoutAndRetry,
} from "./networkResilience";
import { extractJsonObject } from "./responseSanitizer";

export interface CommonVnMedicationPreset {
  id: string;
  brandName: string;
  activeSubstancesText: string;
  groupLabel: string;
  emoji: string;
}

/**
 * Danh mục các loại thuốc không kê đơn (OTC) & thuốc điều trị phổ biến nhất tại các nhà thuốc Việt Nam
 * giúp người dùng chạm chọn nhanh trong 1 giây không cần gõ tên hoạt chất phức tạp.
 */
export const VN_COMMON_MEDICATIONS: CommonVnMedicationPreset[] = [
  {
    id: "med-panadol-extra",
    brandName: "Panadol Extra (Vỉ Đỏ)",
    activeSubstancesText: "Paracetamol (Acetaminophen) 500mg, Caffeine 65mg",
    groupLabel: "Giảm đau • Hạ sốt",
    emoji: "💊",
  },
  {
    id: "med-tiffy-dey",
    brandName: "Tiffy Dey (Thuốc Cảm Sổ Mũi)",
    activeSubstancesText:
      "Paracetamol 500mg, Chlorpheniramine Maleate 2mg, Phenylephrine HCl 5mg",
    groupLabel: "Cảm cúm • Sổ mũi",
    emoji: "🤧",
  },
  {
    id: "med-decolgen-forte",
    brandName: "Decolgen Forte",
    activeSubstancesText:
      "Paracetamol 500mg, Phenylephrine HCl 10mg, Chlorpheniramine Maleate 2mg",
    groupLabel: "Cảm cúm • Nghẹt mũi",
    emoji: "🤧",
  },
  {
    id: "med-efferalgan-500",
    brandName: "Efferalgan / Hapacol 500mg (Viên sủi)",
    activeSubstancesText: "Paracetamol (Acetaminophen) 500mg, Sodium Bicarbonate",
    groupLabel: "Hạ sốt • Giảm đau",
    emoji: "🫧",
  },
  {
    id: "med-ibuprofen-400",
    brandName: "Ibuprofen 400mg (Advil / Gofen)",
    activeSubstancesText: "Ibuprofen 400mg (Nhóm kháng viêm NSAID)",
    groupLabel: "Kháng viêm • Giảm đau",
    emoji: "🔥",
  },
  {
    id: "med-meloxicam-mobic",
    brandName: "Meloxicam 7.5mg / Diclofenac (Đau khớp)",
    activeSubstancesText: "Meloxicam 7.5mg, Diclofenac (Nhóm kháng viêm NSAID)",
    groupLabel: "Xương khớp • Kháng viêm",
    emoji: "🦴",
  },
  {
    id: "med-ciprofloxacin-500",
    brandName: "Kháng sinh Ciprofloxacin 500mg",
    activeSubstancesText: "Ciprofloxacin 500mg (Kháng sinh nhóm Quinolone)",
    groupLabel: "Kháng sinh Quinolone",
    emoji: "🦠",
  },
  {
    id: "med-doxycycline-100",
    brandName: "Kháng sinh Doxycycline 100mg",
    activeSubstancesText: "Doxycycline 100mg (Kháng sinh nhóm Tetracycline)",
    groupLabel: "Kháng sinh • Trị mụn",
    emoji: "🦠",
  },
  {
    id: "med-augmentin",
    brandName: "Kháng sinh Augmentin 625mg / 1g",
    activeSubstancesText: "Amoxicillin, Clavulanic Acid (Nhóm Penicillin)",
    groupLabel: "Kháng sinh hô hấp",
    emoji: "🛡️",
  },
  {
    id: "med-metronidazole",
    brandName: "Kháng sinh Metronidazole 250mg (Flagyl)",
    activeSubstancesText: "Metronidazole 250mg",
    groupLabel: "Kháng sinh tiêu hóa / răng miệng",
    emoji: "🦷",
  },
  {
    id: "med-amlodipine-5",
    brandName: "Amlodipine 5mg (Thuốc Huyết Áp)",
    activeSubstancesText: "Amlodipine 5mg (Chẹn kênh Canxi)",
    groupLabel: "Huyết áp • Tim mạch",
    emoji: "❤️",
  },
  {
    id: "med-coversyl-perindopril",
    brandName: "Coversyl / Perindopril / Losartan (Huyết Áp)",
    activeSubstancesText: "Perindopril, Losartan (Ức chế men chuyển / Thụ thể)",
    groupLabel: "Huyết áp • Bảo vệ thận",
    emoji: "💓",
  },
  {
    id: "med-atorvastatin",
    brandName: "Atorvastatin / Lipitor 10mg (Mỡ Máu)",
    activeSubstancesText: "Atorvastatin 10mg (Nhóm Statin hạ mỡ máu)",
    groupLabel: "Mỡ máu • Cholesterol",
    emoji: "🩸",
  },
  {
    id: "med-berlthyrox",
    brandName: "Berlthyrox / Euthyrox (Tuyến Giáp)",
    activeSubstancesText: "Levothyroxine Sodium",
    groupLabel: "Hormone Tuyến giáp",
    emoji: "🦋",
  },
  {
    id: "med-warfarin-sintrom",
    brandName: "Sintrom / Warfarin (Chống Đông Máu)",
    activeSubstancesText: "Acenocoumarol / Warfarin (Kháng Vitamin K)",
    groupLabel: "Chống đông máu",
    emoji: "🩺",
  },
  {
    id: "med-medrol-prednisolone",
    brandName: "Medrol / Methylprednisolone 16mg",
    activeSubstancesText: "Methylprednisolone (Corticosteroid kháng viêm)",
    groupLabel: "Kháng viêm Corticoid",
    emoji: "⚡",
  },
];

interface PharmacologicalRule {
  id: string;
  canonicalName: string;
  drugMatchKeywords: string[];
  duplicateDanger?: {
    severity: "RED" | "YELLOW";
    overdoseDanger: string;
    safeAction: string;
  };
  foodInteraction: {
    severity: "RED" | "YELLOW";
    conflictingFoodsSummary: string;
    /** Từ khóa để quét tự động sang Tủ Đồ Vitamin & Khi quét thực phẩm ngoài siêu thị */
    foodTriggerKeywords: string[];
    mealTimingRule: string;
    spacingInstruction: string;
  };
  contraindications?: {
    pregnancy?: string;
    asthma?: string;
    g6pd?: string;
    infantOrChild?: string;
  };
}

const PHARMACOLOGICAL_RULES: PharmacologicalRule[] = [
  {
    id: "grp-paracetamol",
    canonicalName: "Paracetamol (Acetaminophen)",
    drugMatchKeywords: [
      "paracetamol",
      "acetaminophen",
      "panadol",
      "efferalgan",
      "hapacol",
      "tiffy",
      "decolgen",
      "pamil",
      "partamol",
      "alaxan",
    ],
    duplicateDanger: {
      severity: "RED",
      overdoseDanger:
        "NGUY CƠ QUÁ LIỀU NGỘ ĐỘC GAN CẤP: Nhiều thuốc cảm cúm, sổ mũi và giảm đau mang tên thương mại khác nhau nhưng cùng chứa Paracetamol! Uống gộp làm vượt ngưỡng tối đa 4.000mg/ngày (hoặc >15mg/kg/lần ở trẻ em).",
      safeAction:
        "Chỉ chọn 1 loại chứa Paracetamol tại một thời điểm, mỗi liều phải cách nhau ít nhất 4–6 tiếng.",
    },
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary: "Rượu, Bia, Đồ uống có cồn & Cà phê quá đậm",
      foodTriggerKeywords: [
        "rượu",
        "bia",
        "ethanol",
        "wine",
        "beer",
        "mirin",
        "sake",
        "rum",
      ],
      mealTimingRule: "Uống sau ăn nhẹ với 1 cốc nước lọc đầy",
      spacingInstruction:
        "TUYỆT ĐỐI KHÔNG uống rượu bia hoặc đồ uống có cồn trong suốt những ngày đang dùng Paracetamol vì làm tăng độc tính phá hủy tế bào gan!",
    },
  },
  {
    id: "grp-nsaid",
    canonicalName: "Kháng viêm không Steroid (NSAIDs: Ibuprofen / Meloxicam / Diclofenac / Aspirin)",
    drugMatchKeywords: [
      "ibuprofen",
      "advil",
      "gofen",
      "meloxicam",
      "mobic",
      "diclofenac",
      "voltaren",
      "naproxen",
      "celecoxib",
      "celebrex",
      "aspirin",
      "piroxicam",
      "etoricoxib",
      "alaxan",
    ],
    duplicateDanger: {
      severity: "RED",
      overdoseDanger:
        "NGUY CƠ XUẤT HUYẾT DẠ DÀY & SUY THẬN: Tuyệt đối không uống gộp 2 loại thuốc giảm đau kháng viêm nhóm NSAIDs cùng lúc (không tăng hiệu quả giảm đau nhưng nhân đôi nguy cơ loét thủng dạ dày)!",
      safeAction:
        "Chỉ dùng đúng 1 thuốc kháng viêm NSAID theo chỉ định bác sĩ và bắt buộc uống lúc no.",
    },
    foodInteraction: {
      severity: "YELLOW",
      conflictingFoodsSummary:
        "Rượu bia, Cà phê lúc đói, Đồ chua cay & Dầu cá Omega-3 / Ginkgo liều cao",
      foodTriggerKeywords: [
        "rượu",
        "bia",
        "cà phê",
        "coffee",
        "omega-3",
        "omega 3",
        "fish oil",
        "dầu cá",
        "ginkgo",
      ],
      mealTimingRule: "BẮT BUỘC uống ngay sau bữa ăn no (không bao giờ uống lúc bụng đói)",
      spacingInstruction:
        "Tránh rượu bia, cà phê đậm lúc đói gây kích ứng dạ dày; lưu ý thận trọng nếu đang uống kèm Dầu cá Omega-3 liều cao vì tăng nguy cơ bầm tím/chảy máu.",
    },
    contraindications: {
      pregnancy:
        "Nhóm kháng viêm NSAID (Ibuprofen, Meloxicam, Diclofenac...) chống chỉ định cho phụ nữ mang thai (đặc biệt 3 tháng đầu và 3 tháng cuối gây đóng sớm ống động mạch thai nhi)!",
      asthma:
        "Người có cơ địa Hen suyễn cần thận trọng cao với Aspirin & NSAIDs vì có thể khởi phát cơn co thắt phế quản cấp!",
      infantOrChild:
        "Aspirin chống chỉ định cho trẻ nhỏ khi sốt siêu vi (nguy cơ Hội chứng Reye); các NSAID khác cần tính liều chặt chẽ theo cân nặng.",
    },
  },
  {
    id: "grp- sedating-antihistamine",
    canonicalName: "Kháng Histamin gây buồn ngủ (Chlorpheniramine / Diphenhydramine / Promethazine)",
    drugMatchKeywords: [
      "chlorpheniramine",
      "clorpheniramin",
      "diphenhydramine",
      "promethazine",
      "phenergan",
      "tiffy",
      "decolgen",
    ],
    duplicateDanger: {
      severity: "YELLOW",
      overdoseDanger:
        "Trùng lặp hoạt chất chống dị ứng/sổ mũi thế hệ 1 gây ngủ gà mạnh, khô miệng, tim đập nhanh và bí tiểu ở người lớn tuổi.",
      safeAction:
        "Không uống gộp 2 viên cảm sổ mũi cùng lúc và tuyệt đối không lái xe máy/ô tô ngay sau khi uống.",
    },
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary: "Rượu bia & Đồ uống có cồn (ức chế thần kinh trung ương)",
      foodTriggerKeywords: ["rượu", "bia", "wine", "beer", "cồn thực phẩm"],
      mealTimingRule: "Ưu tiên uống buổi tối trước ngủ hoặc khi nghỉ ngơi tại nhà",
      spacingInstruction:
        "Không dùng chung đồ uống có cồn vì gây buồn ngủ sâu và mất phản xạ nguy hiểm.",
    },
  },
  {
    id: "grp-tetracycline-quinolone",
    canonicalName: "Kháng sinh Tetracycline / Quinolone (Doxycycline, Ciprofloxacin, Levofloxacin)",
    drugMatchKeywords: [
      "ciprofloxacin",
      "levofloxacin",
      "ofloxacin",
      "moxifloxacin",
      "doxycycline",
      "tetracycline",
      "minocycline",
    ],
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary:
        "Sữa bò, Sữa chua, Phô mai & Các viên Canxi, Sắt, Kẽm, Magie",
      foodTriggerKeywords: [
        "sữa bò",
        "sữa tươi",
        "milk powder",
        "whey",
        "casein",
        "phô mai",
        "cheese",
        "sữa chua",
        "yogurt",
        "calcium",
        "canxi",
        "aquamin",
        "iron",
        "sắt",
        "ferrous",
        "zinc",
        "kẽm",
        "magnesium",
        "magie",
      ],
      mealTimingRule:
        "Uống với 1 cốc nước lọc đầy ở tư thế ngồi/đứng thẳng (Doxycycline tránh nằm ngay trong 30 phút để không loét thực quản)",
      spacingInstruction:
        "BẮT BUỘC CÁCH LY Sữa bò, Sữa chua, Phô mai và các viên Canxi / Sắt / Kẽm / Magie ít nhất 2–3 TIẾNG trước hoặc sau khi uống kháng sinh (ion kim loại tạo kết tủa làm mất 50–80% tác dụng diệt khuẩn)!",
    },
    contraindications: {
      pregnancy:
        "Kháng sinh nhóm Tetracycline (Doxycycline) và Quinolone (Ciprofloxacin/Levofloxacin) CHỐNG CHỈ ĐỊNH trong thai kỳ (ảnh hưởng xương, sụn khớp và mầm răng thai nhi)!",
      g6pd: "Kháng sinh nhóm Fluoroquinolone (Ciprofloxacin, Levofloxacin) chống chỉ định cho người thiếu men G6PD vì nguy cơ gây tan máu cấp!",
      infantOrChild:
        "Trẻ nhỏ tránh tự ý dùng Tetracycline/Doxycycline (gây vàng xỉn men răng vĩnh viễn ở trẻ <8 tuổi) và Quinolone (ảnh hưởng sụn tăng trưởng).",
    },
  },
  {
    id: "grp-metronidazole",
    canonicalName: "Kháng sinh Metronidazole / Tinidazole",
    drugMatchKeywords: [
      "metronidazole",
      "tinidazole",
      "flagyl",
      "rodogyl",
      "klion",
    ],
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary:
        "CẤM TUYỆT ĐỐI Rượu, Bia, Rượu vang, Nước xốt có rượu (Mirin/Rum) & Trái cây lên men",
      foodTriggerKeywords: [
        "rượu",
        "bia",
        "wine",
        "beer",
        "mirin",
        "sake",
        "rum",
        "ethanol",
      ],
      mealTimingRule: "Uống ngay trong hoặc sau bữa ăn để giảm vị đắng kim loại & buồn nôn",
      spacingInstruction:
        "KIÊNG TUYỆT ĐỐI mọi giọt rượu bia trong suốt đợt uống và ít nhất 48–72 giờ sau viên cuối cùng (gây hội chứng Disulfiram: đỏ bừng mặt, nôn thốc tháo, khó thở, tụt huyết áp cấp)!",
    },
  },
  {
    id: "grp-statin-ccb",
    canonicalName: "Thuốc Mỡ máu Statin & Huyết áp Chẹn kênh Canxi (Atorvastatin, Simvastatin, Amlodipine, Felodipine)",
    drugMatchKeywords: [
      "atorvastatin",
      "lipitor",
      "simvastatin",
      "lovastatin",
      "rosuvastatin",
      "crestor",
      "amlodipine",
      "amlo",
      "felodipine",
      "plendil",
      "nifedipine",
    ],
    duplicateDanger: {
      severity: "YELLOW",
      overdoseDanger:
        "Đang có nhiều thuốc tim mạch/mỡ máu cùng nhóm — hãy đối chiếu kỹ toa bác sĩ tránh uống nhầm 2 biệt dược trùng hoạt chất.",
      safeAction: "Kiểm tra lại tên hoạt chất in nhỏ bên dưới tên thương mại.",
    },
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary:
        "Bưởi chùm / Nước ép Bưởi (Grapefruit / Pomelo), Rượu bia & Đồ ăn quá mặn nhiều mỡ bão hòa",
      foodTriggerKeywords: [
        "bưởi",
        "grapefruit",
        "pomelo",
        "rượu",
        "bia",
      ],
      mealTimingRule:
        "Uống cố định 1 khung giờ mỗi ngày (Amlodipine thường buổi sáng; Statin thường buổi tối)",
      spacingInstruction:
        "TRÁNH ĂN BƯỞI / UỐNG NƯỚC ÉP BƯỞI lượng nhiều vì hoạt chất Furanocoumarin trong bưởi ức chế men gan CYP3A4 làm nồng độ thuốc tăng vọt trong máu (gây tụt huyết áp mạnh hoặc đau mỏi tiêu cơ vân)!",
    },
    contraindications: {
      pregnancy:
        "Thuốc hạ mỡ máu nhóm Statin (Atorvastatin, Rosuvastatin...) CHỐNG CHỈ ĐỊNH tuyệt đối cho phụ nữ đang mang thai và cho con bú!",
    },
  },
  {
    id: "grp-acei-arb",
    canonicalName: "Thuốc Huyết áp Ức chế men chuyển / Thụ thể (Perindopril / Coversyl, Losartan, Valsartan)",
    drugMatchKeywords: [
      "perindopril",
      "coversyl",
      "enalapril",
      "lisinopril",
      "captopril",
      "ramipril",
      "losartan",
      "valsartan",
      "telmisartan",
      "irbesartan",
      "spironolactone",
    ],
    foodInteraction: {
      severity: "YELLOW",
      conflictingFoodsSummary:
        "Muối ăn kiêng giàu Kali (Potassium Chloride / KCl), Bổ sung Kali liều cao & Thực phẩm quá mặn",
      foodTriggerKeywords: [
        "potassium chloride",
        "kali clorua",
        "bổ sung kali",
      ],
      mealTimingRule: "Coversyl/Perindopril ưu tiên uống buổi sáng trước ăn; Losartan uống trước hoặc sau ăn",
      spacingInstruction:
        "Không tự ý dùng muối giảm Natri loại thay bằng Kali (KCl) hoặc viên uống Kali vì thuốc nhóm này giữ Kali, dễ gây tăng Kali máu nguy hiểm cho nhịp tim!",
    },
    contraindications: {
      pregnancy:
        "Thuốc huyết áp nhóm ACEi / ARB (Coversyl, Losartan, Valsartan...) CHỐNG CHỈ ĐỊNH cho phụ nữ mang thai (gây suy thận thai nhi)!",
    },
  },
  {
    id: "grp-levothyroxine",
    canonicalName: "Hormone Tuyến giáp (Levothyroxine / Berlthyrox / Euthyrox)",
    drugMatchKeywords: ["levothyroxine", "berlthyrox", "euthyrox", "thyrozol"],
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary:
        "Sữa đậu nành / Đậu phụ, Cà phê sáng, Sữa bò, Chất xơ cao & Viên Sắt / Viên Canxi",
      foodTriggerKeywords: [
        "đậu nành",
        "soy",
        "cà phê",
        "coffee",
        "canxi",
        "calcium",
        "iron",
        "sắt",
        "ferrous",
        "sữa bò",
        "milk",
      ],
      mealTimingRule:
        "Uống SÁNG SỚM LÚC BỤNG RỖNG với nước lọc, trước bữa ăn sáng ít nhất 30–60 phút",
      spacingInstruction:
        "BẮT BUỘC CÁCH LY Viên Sắt, Viên Canxi, Sữa bò và Sữa đậu nành ít nhất 4 TIẾNG sau khi uống thuốc tuyến giáp (uống gần làm mất tác dụng hormone)!",
    },
  },
  {
    id: "grp-warfarin",
    canonicalName: "Thuốc Chống đông máu Kháng Vitamin K (Sintrom / Acenocoumarol / Warfarin)",
    drugMatchKeywords: ["warfarin", "acenocoumarol", "sintrom", "coumadin"],
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary:
        "Viên bổ sung Vitamin K / K2 (MK7), Rau lá xanh đậm ăn thất thường, Ginkgo Biloba, Nhân sâm & Rượu bia",
      foodTriggerKeywords: [
        "vitamin k",
        "vitamin k1",
        "vitamin k2",
        "mk7",
        "mk-7",
        "ginkgo",
        "nhân sâm",
        "ginseng",
        "rượu",
      ],
      mealTimingRule: "Uống đúng giờ cố định theo đơn tim mạch và xét nghiệm INR định kỳ",
      spacingInstruction:
        "TUYỆT ĐỐI KHÔNG tự ý uống thực phẩm chức năng có chứa Vitamin K2 (như một số viên Canxi D3-K2!) vì Vitamin K đối kháng trực tiếp làm mất tác dụng chống đông gây huyết khối!",
    },
    contraindications: {
      pregnancy:
        "Warfarin / Sintrom chống chỉ định trong thai kỳ (cần bác sĩ chuyên khoa đổi sang phác đồ tiêm an toàn cho mẹ bầu).",
    },
  },
  {
    id: "grp-corticoid",
    canonicalName: "Corticosteroid đường uống (Medrol / Methylprednisolone / Prednisolone)",
    drugMatchKeywords: [
      "methylprednisolone",
      "medrol",
      "prednisolone",
      "prednisone",
      "dexamethasone",
      "betamethasone",
    ],
    foodInteraction: {
      severity: "YELLOW",
      conflictingFoodsSummary:
        "Đồ ăn mặn nhiều Muối Natri, Đường ngọt cao, Rượu bia & Cà phê lúc đói",
      foodTriggerKeywords: ["rượu", "bia"],
      mealTimingRule:
        "Uống vào BUỔI SÁNG (khoảng 08:00) NGAY SAU KHI ĂN NO để thuận nhịp sinh học tuyến thượng thận và bảo vệ dạ dày",
      spacingInstruction:
        "Cần ăn nhạt giảm muối (tránh phù giữ nước, tăng huyết áp) và hạn chế đường ngọt (thuốc dễ làm tăng đường huyết tạm thời).",
    },
  },
  {
    id: "grp-oral-retinoid",
    canonicalName: "Isotretinoin đường uống trị mụn nặng (Acnotin / Roaccutane)",
    drugMatchKeywords: ["isotretinoin", "acnotin", "roaccutane", "curacne"],
    duplicateDanger: {
      severity: "RED",
      overdoseDanger:
        "Không được uống kèm viên Vitamin A hoặc kháng sinh nhóm Tetracycline (Doxycycline) vì gây ngộ độc Vitamin A và tăng áp lực nội sọ lành tính!",
      safeAction: "Ngưng mọi TPCN chứa Vitamin A và tuyệt đối không phối hợp Doxycycline.",
    },
    foodInteraction: {
      severity: "RED",
      conflictingFoodsSummary:
        "Viên bổ sung Vitamin A / Dầu gan cá tuyết & Rượu bia",
      foodTriggerKeywords: [
        "vitamin a",
        "retinyl",
        "cod liver oil",
        "dầu gan cá",
        "rượu",
        "bia",
      ],
      mealTimingRule: "Uống ngay trong bữa ăn chính (thuốc tan trong chất béo)",
      spacingInstruction:
        "Kiêng tuyệt đối rượu bia (bảo vệ men gan & mỡ máu) và không uống thêm bất kỳ viên Vitamin tổng hợp nào có chứa Vitamin A!",
    },
    contraindications: {
      pregnancy:
        "CẤM TUYỆT ĐỐI MỨC CAO NHẤT CHO MẸ BẦU & PHỤ NỮ DỰ ĐỊNH MANG THAI: Isotretinoin gây dị tật thai nhi nghiêm trọng!",
    },
  },
];

function matchRulesForMedication(med: MedicationItem): PharmacologicalRule[] {
  const haystack = `${med.brandName} ${med.activeSubstancesText}`.toLowerCase();
  return PHARMACOLOGICAL_RULES.filter((rule) =>
    rule.drugMatchKeywords.some((kw) => haystack.includes(kw))
  );
}

/**
 * Kiểm toán toàn diện Tủ Thuốc của 1 thành viên:
 * 1. Bắt trùng hoạt chất gốc giữa các viên thuốc đang uống (VD: Panadol + Tiffy cùng chứa Paracetamol!).
 * 2. Đối chiếu chéo với Tủ Đồ Vitamin/Sữa đang có ở nhà (VD: Ciprofloxacin đụng Canxi/Sắt; Sintrom đụng Vitamin K2!).
 * 3. Kiểm tra chống chỉ định với Hồ sơ sức khỏe (Mẹ bầu, Hen suyễn, G6PD, Trẻ nhỏ).
 */
export function auditMedicationCabinet({
  medications,
  shelfItems,
  profile,
}: {
  medications: MedicationItem[];
  shelfItems: ShelfItem[];
  profile?: UserProfile;
}): MedicationAuditReport {
  const duplicateAlerts: DuplicateActiveAlert[] = [];
  const foodDrugAlerts: FoodDrugInteractionAlert[] = [];
  const profileContraindications: ProfileDrugContraindication[] = [];

  if (medications.length === 0) {
    return { duplicateAlerts, foodDrugAlerts, profileContraindications };
  }

  const byRuleMap = new Map<
    string,
    { rule: PharmacologicalRule; meds: MedicationItem[] }
  >();

  for (const med of medications) {
    const matchedRules = matchRulesForMedication(med);
    for (const rule of matchedRules) {
      const entry = byRuleMap.get(rule.id) || { rule, meds: [] };
      entry.meds.push(med);
      byRuleMap.set(rule.id, entry);
    }
  }

  // Kiểm tra phối hợp cấm kỵ đặc biệt: Isotretinoin + Tetracycline (Doxycycline)
  const isoEntry = byRuleMap.get("grp-oral-retinoid");
  const tetraEntry = byRuleMap.get("grp-tetracycline-quinolone");
  if (
    isoEntry &&
    tetraEntry &&
    tetraEntry.meds.some((m) =>
      `${m.brandName} ${m.activeSubstancesText}`
        .toLowerCase()
        .includes("cycline")
    )
  ) {
    duplicateAlerts.push({
      canonicalGroup: "Phối hợp cấm kỵ: Isotretinoin + Doxycycline/Tetracycline",
      severity: "RED",
      involvedMedications: [
        ...isoEntry.meds.map((m) => m.brandName),
        ...tetraEntry.meds.map((m) => m.brandName),
      ],
      overdoseDanger:
        "Phối hợp Isotretinoin đường uống với kháng sinh nhóm Tetracycline gây nguy cơ tăng áp lực nội sọ (đau đầu dữ dội, mờ mắt)!",
      safeAction:
        "Ngưng phối hợp ngay và hỏi lại bác sĩ da liễu kê đơn.",
    });
  }

  const profileCondText = [
    ...(profile?.conditions || []),
    ...(profile?.allergies || []),
  ]
    .join(" | ")
    .toLowerCase();
  const isPregnant =
    profileCondText.includes("thai") ||
    profileCondText.includes("bầu") ||
    profileCondText.includes("pregnant");
  const hasAsthma =
    profileCondText.includes("hen suyễn") || profileCondText.includes("asthma");
  const hasG6pd = profileCondText.includes("g6pd");
  const isChildOrInfant =
    profileCondText.includes("dưới 1 tuổi") ||
    profileCondText.includes("1 - 3 tuổi") ||
    profileCondText.includes("trẻ nhỏ") ||
    profileCondText.includes("bé ");

  for (const { rule, meds } of byRuleMap.values()) {
    // 1. Cảnh báo Trùng hoạt chất gốc khi có >= 2 loại thuốc rơi vào cùng nhóm nguy hiểm
    if (meds.length >= 2 && rule.duplicateDanger) {
      duplicateAlerts.push({
        canonicalGroup: rule.canonicalName,
        severity: rule.duplicateDanger.severity,
        involvedMedications: meds.map((m) => m.brandName),
        overdoseDanger: rule.duplicateDanger.overdoseDanger,
        safeAction: rule.duplicateDanger.safeAction,
      });
    }

    // 2. Cảnh báo Tương kỵ Thực phẩm – Thuốc & Soi chéo sang Tủ Đồ Vitamin/Thực phẩm ở nhà
    const matchedShelfNames = shelfItems
      .filter((sItem) => {
        const sText = `${sItem.name} ${sItem.ingredientsText}`.toLowerCase();
        return rule.foodInteraction.foodTriggerKeywords.some((kw) =>
          sText.includes(kw)
        );
      })
      .map((s) => s.name);

    foodDrugAlerts.push({
      id: `fd_${rule.id}`,
      medicationName: meds.map((m) => m.brandName).join(" / "),
      activeGroup: rule.canonicalName,
      severity:
        matchedShelfNames.length > 0 ? "RED" : rule.foodInteraction.severity,
      conflictingFoodsSummary: rule.foodInteraction.conflictingFoodsSummary,
      matchedInMyShelf: matchedShelfNames,
      mealTimingRule: rule.foodInteraction.mealTimingRule,
      spacingInstruction: rule.foodInteraction.spacingInstruction,
    });

    // 3. Kiểm tra chống chỉ định trên Hồ sơ sức khỏe của thành viên
    const medJoined = meds.map((m) => m.brandName).join(", ");
    if (isPregnant && rule.contraindications?.pregnancy) {
      profileContraindications.push({
        medicationName: medJoined,
        severity: "RED",
        reason: rule.contraindications.pregnancy,
      });
    }
    if (hasAsthma && rule.contraindications?.asthma) {
      profileContraindications.push({
        medicationName: medJoined,
        severity: "RED",
        reason: rule.contraindications.asthma,
      });
    }
    if (hasG6pd && rule.contraindications?.g6pd) {
      profileContraindications.push({
        medicationName: medJoined,
        severity: "RED",
        reason: rule.contraindications.g6pd,
      });
    }
    if (isChildOrInfant && rule.contraindications?.infantOrChild) {
      profileContraindications.push({
        medicationName: medJoined,
        severity: "RED",
        reason: rule.contraindications.infantOrChild,
      });
    }
  }

  return {
    duplicateAlerts,
    foodDrugAlerts,
    profileContraindications,
  };
}

/**
 * Kết nối trực tiếp Tủ Thuốc đang uống vào luồng Quét Nhãn Thực Phẩm / Đồ Uống / Thuốc mới:
 * - Nếu quét Hộp Sữa / Phô mai / Viên Canxi trong lúc đang uống Ciprofloxacin / Doxycycline / Levothyroxine -> Báo cảnh báo tương kỵ thuốc!
 * - Nếu quét Nước Bưởi trong lúc Ông Bà đang uống Amlodipine / Atorvastatin -> Báo ĐỎ!
 * - Nếu quét Viên Thuốc Cảm mới chứa Paracetamol trong lúc Tủ Thuốc đã có Panadol/Tiffy -> Báo ĐỎ trùng hoạt chất!
 */
export function enrichScanWithActiveMedications(
  analysis: ScanAnalysisResponse,
  profiles: UserProfile[],
  allMedications: MedicationItem[]
): ScanAnalysisResponse {
  if (!analysis.is_readable || allMedications.length === 0) {
    return analysis;
  }

  const productHaystack = [
    analysis.product_name,
    analysis.product_category,
    ...(analysis.detected_ingredients || []),
  ]
    .join(" | ")
    .toLowerCase();

  // Không kiểm tra tương kỵ ăn uống trên mỹ phẩm bôi ngoài da
  const isTopicalSkincare =
    productHaystack.includes("sữa rửa mặt") ||
    productHaystack.includes("kem chống nắng") ||
    productHaystack.includes("nước tẩy trang") ||
    productHaystack.includes("dầu gội") ||
    productHaystack.includes("serum") ||
    productHaystack.includes("toner");

  if (isTopicalSkincare) {
    return analysis;
  }

  const nextResults: ProfileScanResult[] = analysis.profile_results.map((pr) => {
    const memberMeds = allMedications.filter(
      (m) => m.profileId === pr.profile_id
    );
    if (memberMeds.length === 0) return pr;

    const addedWarnings: MatchedSubstance[] = [];
    let nextStatus: ScanStatus = pr.status;

    for (const med of memberMeds) {
      const rules = matchRulesForMedication(med);
      for (const rule of rules) {
        // 1. Kiểm tra nếu người dùng đang quét 1 hộp thuốc mới trùng hoạt chất gốc với thuốc đang uống trong Tủ!
        const scannedSameDrugGroup =
          rule.duplicateDanger &&
          rule.drugMatchKeywords.some((kw) => productHaystack.includes(kw));

        if (scannedSameDrugGroup && rule.duplicateDanger) {
          addedWarnings.push({
            name: `💊 Trùng hoạt chất thuốc với "${med.brandName}" (${rule.canonicalName})`,
            severity: rule.duplicateDanger.severity,
            reason: `${rule.duplicateDanger.overdoseDanger} ${rule.duplicateDanger.safeAction}`,
          });
          if (rule.duplicateDanger.severity === "RED") nextStatus = "RED";
          else if (nextStatus === "GREEN") nextStatus = "YELLOW";
          continue;
        }

        // 2. Kiểm tra tương kỵ Thực phẩm / Vitamin vừa quét với thuốc đang uống trong Tủ!
        const matchedFoodKw = rule.foodInteraction.foodTriggerKeywords.find(
          (kw) => productHaystack.includes(kw)
        );
        if (matchedFoodKw) {
          const isStrictAvoid =
            matchedFoodKw.includes("rượu") ||
            matchedFoodKw.includes("bia") ||
            matchedFoodKw.includes("bưởi") ||
            matchedFoodKw.includes("grapefruit") ||
            matchedFoodKw.includes("vitamin k") ||
            matchedFoodKw.includes("vitamin a");

          const sev: "RED" | "YELLOW" = isStrictAvoid ? "RED" : "YELLOW";
          addedWarnings.push({
            name: `💊 Tương kỵ với thuốc đang uống "${med.brandName}"`,
            severity: sev,
            reason: rule.foodInteraction.spacingInstruction,
          });
          if (sev === "RED") nextStatus = "RED";
          else if (nextStatus === "GREEN") nextStatus = "YELLOW";
        }
      }
    }

    if (addedWarnings.length === 0) return pr;

    const leadMsg =
      addedWarnings[0].severity === "RED"
        ? `Cảnh báo tương tác trực tiếp với thuốc đang uống trong Tủ Thuốc! `
        : `Lưu ý giãn cách giờ dùng với thuốc đang uống trong Tủ Thuốc. `;

    return {
      ...pr,
      status: nextStatus,
      main_reason: `${leadMsg}${pr.main_reason}`.slice(0, 480),
      advice:
        nextStatus === "RED"
          ? addedWarnings[0].reason.slice(0, 340)
          : `${addedWarnings[0].reason.slice(0, 220)}`,
      matched_substances: [...addedWarnings, ...pr.matched_substances].slice(
        0,
        22
      ),
    };
  });

  return {
    ...analysis,
    profile_results: nextResults,
  };
}

/**
 * Dùng Gemini Vision đọc ảnh chụp Vỉ Thuốc / Vỏ Hộp Thuốc / Toa Thuốc để tự trích xuất
 * danh sách thuốc + hoạt chất gốc đưa thẳng vào Tủ Thuốc!
 */
export async function extractMedicationsFromPhotoWithGemini({
  apiKey,
  proxyUrl,
  model,
  base64Data,
  signal,
}: {
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  base64Data: string;
  signal?: AbortSignal;
}): Promise<
  Array<{
    brandName: string;
    activeSubstancesText: string;
    dosageNote: string;
  }>
> {
  const cleanKey = apiKey.trim();
  const cleanProxy = (proxyUrl || "").trim().replace(/\/+$/, "");

  const promptText = `Bạn là dược sĩ lâm sàng của SafeScan AI. Hãy đọc ảnh vỉ thuốc, hộp thuốc hoặc đơn thuốc này và trích xuất các thuốc nhận diện được.
Với mỗi thuốc, bắt buộc ghi rõ TÊN HOẠT CHẤT GỐC chuẩn quốc tế (ví dụ nếu thấy Panadol/Tiffy/Hapacol/Efferalgan thì ghi rõ có "Paracetamol"; nếu thấy Augmentin ghi "Amoxicillin, Clavulanic Acid").
Trả về JSON đúng cấu trúc:
{
  "is_readable": boolean,
  "medications": [
    {
      "brandName": "Tên thuốc đọc được trên vỉ/toa",
      "activeSubstancesText": "Hoạt chất gốc + hàm lượng (VD: Paracetamol 500mg, Caffeine 65mg)",
      "dosageNote": "Gợi ý ngắn thời điểm uống (nếu có trên ảnh)"
    }
  ]
}`;

  if (!cleanKey && cleanProxy) {
    const res = await fetchWithTimeoutAndRetry({
      url: `${cleanProxy}/api/analyze`,
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + 3000,
      maxRetries: DEFAULT_MAX_RETRIES,
      externalSignal: signal,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskType: "pill",
          base64Data,
          mimeType: "image/jpeg",
          profiles: [{ id: "pill", name: "Pill", conditions: [], active_ingredients: [], allergies: [] }],
          model,
        }),
      },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(json?.error || `Lỗi máy chủ Proxy (HTTP ${res.status}).`);
    }
    const list = Array.isArray(json?.medications) ? json.medications : [];
    return list
      .map((m: Record<string, unknown>) => ({
        brandName: String(m?.brandName || "").trim(),
        activeSubstancesText: String(m?.activeSubstancesText || "").trim(),
        dosageNote: String(m?.dosageNote || "").trim(),
      }))
      .filter((m: { brandName: string }) => m.brandName.length > 0);
  }

  const targetModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    targetModel
  )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const res = await fetchWithTimeoutAndRetry({
    url: endpoint,
    timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + 3000,
    maxRetries: DEFAULT_MAX_RETRIES,
    externalSignal: signal,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: promptText },
              { inlineData: { mimeType: "image/jpeg", data: base64Data } },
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

  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(
      err?.error?.message || `Không thể đọc ảnh vỉ thuốc (HTTP ${res.status}).`
    );
  }

  const data = await res.json();
  const rawText =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || "")
      .join("") || "";
  const parsed = extractJsonObject(rawText);
  const rawMeds = Array.isArray(parsed.medications) ? parsed.medications : [];

  return rawMeds
    .map((m: unknown) => {
      const obj = (m && typeof m === "object" ? m : {}) as Record<
        string,
        unknown
      >;
      return {
        brandName: String(obj.brandName || "").trim(),
        activeSubstancesText: String(obj.activeSubstancesText || "").trim(),
        dosageNote: String(obj.dosageNote || "").trim(),
      };
    })
    .filter((m) => m.brandName.length > 0);
}
