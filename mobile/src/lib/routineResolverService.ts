import {
  RoutineSlotItem,
  ShelfItem,
  SkincareRoutinePlan,
  SupplementSchedulePlan,
  SupplementTimeSlot,
} from "../types/safescan";

export const SAMPLE_SKINCARE_SHELF_TEMPLATE: Array<
  Omit<ShelfItem, "id" | "profileId" | "addedAt">
> = [
  {
    name: "Sữa Rửa Mặt Dịu Nhẹ Cetaphil B5",
    category: "skincare",
    ingredientsText: "Aqua, Glycerin, Cetearyl Alcohol, Panthenol, Niacinamide",
    ingredientsList: ["Aqua", "Glycerin", "Cetearyl Alcohol", "Panthenol", "Niacinamide"],
    paoMonths: 12,
  },
  {
    name: "Serum Vitamin C 15% L-Ascorbic Acid Sáng Da",
    category: "skincare",
    ingredientsText: "Water, L-Ascorbic Acid (15%), Ferulic Acid, Tocopherol",
    ingredientsList: ["Water", "L-Ascorbic Acid (15%)", "Ferulic Acid", "Tocopherol"],
    paoMonths: 3,
  },
  {
    name: "Dung Dịch Tẩy Tế Bào Chết Paula's Choice BHA 2%",
    category: "skincare",
    ingredientsText: "Water, Methylpropanediol, Salicylic Acid (2%), Camellia Oleifera",
    ingredientsList: ["Water", "Methylpropanediol", "Salicylic Acid (2%)"],
    paoMonths: 6,
  },
  {
    name: "Kem Đêm Tái Tạo Da Retinol 0.5%",
    category: "skincare",
    ingredientsText: "Aqua, Glycerin, Caprylic/Capric Triglyceride, Retinol (0.5%), Squalane",
    ingredientsList: ["Aqua", "Glycerin", "Retinol (0.5%)", "Squalane"],
    paoMonths: 6,
  },
  {
    name: "Kem Dưỡng Phục Hồi La Roche-Posay Cicaplast B5+",
    category: "skincare",
    ingredientsText: "Aqua, Glycerin, Panthenol (5%), Madecassoside, Shea Butter",
    ingredientsList: ["Aqua", "Glycerin", "Panthenol (5%)", "Madecassoside"],
    paoMonths: 12,
  },
  {
    name: "Kem Chống Nắng Vật Lý Anessa Mild Milk SPF50+",
    category: "skincare",
    ingredientsText: "Water, Zinc Oxide, Titanium Dioxide, Squalane, Sodium Hyaluronate",
    ingredientsList: ["Water", "Zinc Oxide", "Titanium Dioxide", "Squalane"],
    paoMonths: 12,
  },
];

export const SAMPLE_SUPPLEMENT_SHELF_TEMPLATE: Array<
  Omit<ShelfItem, "id" | "profileId" | "addedAt">
> = [
  {
    name: "Viên Sắt Hữu Cơ Ferrous Bisglycinate + Vitamin C",
    category: "supplement",
    ingredientsText: "Iron (Ferrous Bisglycinate 28mg), Vitamin C (Ascorbic Acid 60mg), Folic Acid",
    ingredientsList: ["Iron (Sắt 28mg)", "Vitamin C (60mg)", "Folic Acid"],
  },
  {
    name: "Viên Canxi Hữu Cơ Tảo Biển + Vitamin D3 K2",
    category: "supplement",
    ingredientsText: "Calcium Carbonate / Aquamin F (600mg), Vitamin D3, Vitamin K2 MK7",
    ingredientsList: ["Canxi (Calcium 600mg)", "Vitamin D3", "Vitamin K2"],
  },
  {
    name: "Viên Kẽm Liều Cao Zinc Picolinate 30mg",
    category: "supplement",
    ingredientsText: "Zinc Picolinate (Kẽm 30mg)",
    ingredientsList: ["Zinc Picolinate (Kẽm 30mg)"],
  },
  {
    name: "Viên Khoáng Chất Đồng (Copper Bisglycinate 2mg) & Magie Tối",
    category: "supplement",
    ingredientsText: "Copper (Đồng 2mg), Magnesium Glycinate (Magie 200mg)",
    ingredientsList: ["Copper (Đồng 2mg)", "Magnesium Glycinate (Magie 200mg)"],
  },
];

function hasAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((k) => lower.includes(k.toLowerCase()));
}

interface ClassifiedSkincare {
  item: ShelfItem;
  isCleanser: boolean;
  isSunscreen: boolean;
  isMoisturizer: boolean;
  hasVitaminC: boolean;
  hasRetinoid: boolean;
  hasExfoliantAcid: boolean;
  hasBenzoylPeroxide: boolean;
  hasCopperPeptide: boolean;
  isSoothingHydrator: boolean;
}

function classifySkincareItem(item: ShelfItem): ClassifiedSkincare {
  const joined = `${item.name} ${item.ingredientsText}`.toLowerCase();

  const isCleanser = hasAny(joined, [
    "sữa rửa mặt",
    "rửa mặt",
    "tẩy trang",
    "cleanser",
    "micellar",
    "facial wash",
  ]);
  const isSunscreen = hasAny(joined, [
    "chống nắng",
    "sunscreen",
    "suncream",
    "sun milk",
    "spf",
  ]);
  const hasRetinoid = hasAny(joined, [
    "retinol",
    "tretinoin",
    "adapalene",
    "retinal",
    "differin",
    "tazarotene",
  ]);
  const hasExfoliantAcid =
    !isCleanser &&
    hasAny(joined, [
      "salicylic acid",
      "bha",
      "glycolic acid",
      "lactic acid",
      "mandelic acid",
      "aha",
      "pha",
      "gluconolactone",
    ]);
  const hasVitaminC = hasAny(joined, [
    "ascorbic acid",
    "vitamin c",
    "ethyl ascorbic",
    "sodium ascorbyl",
  ]);
  const hasBenzoylPeroxide =
    !isCleanser && hasAny(joined, ["benzoyl peroxide", "bpo"]);
  const hasCopperPeptide = hasAny(joined, [
    "copper tripeptide",
    "ghk-cu",
    "peptide đồng",
  ]);

  const isMoisturizer =
    !isCleanser &&
    !isSunscreen &&
    !hasRetinoid &&
    !hasExfoliantAcid &&
    hasAny(joined, [
      "kem dưỡng",
      "baume",
      "cream",
      "lotion",
      "gel dưỡng",
      "ceramide",
      "cicaplast",
    ]);

  const isSoothingHydrator =
    !isCleanser &&
    !isSunscreen &&
    !hasRetinoid &&
    !hasExfoliantAcid &&
    !hasVitaminC &&
    !hasBenzoylPeroxide;

  return {
    item,
    isCleanser,
    isSunscreen,
    isMoisturizer,
    hasVitaminC,
    hasRetinoid,
    hasExfoliantAcid,
    hasBenzoylPeroxide,
    hasCopperPeptide,
    isSoothingHydrator,
  };
}

/**
 * Tự động xếp lịch Sáng / Tối và Chẵn / Lẻ cho các món Mỹ phẩm trong Tủ Đồ
 * để hóa giải mọi xung đột hoạt chất (Vitamin C, Retinol, AHA/BHA, Benzoyl Peroxide, Peptide Đồng).
 */
export function resolveSkincareRoutine(
  allItems: ShelfItem[]
): SkincareRoutinePlan {
  const skincareItems = allItems.filter((x) => x.category === "skincare");
  const classified = skincareItems.map(classifySkincareItem);

  const morningSteps: RoutineSlotItem[] = [];
  const evenNightSteps: RoutineSlotItem[] = [];
  const oddNightSteps: RoutineSlotItem[] = [];
  const sundayRecoverySteps: RoutineSlotItem[] = [];
  const resolvedConflicts: string[] = [];
  const safetyTips: string[] = [];

  const anyRetinoid = classified.some((c) => c.hasRetinoid);
  const anyAcid = classified.some((c) => c.hasExfoliantAcid);
  const anyVitC = classified.some((c) => c.hasVitaminC);
  const anyBpo = classified.some((c) => c.hasBenzoylPeroxide);
  const anyCopper = classified.some((c) => c.hasCopperPeptide);
  const anySunscreen = classified.some((c) => c.isSunscreen);

  // 1. Bước làm sạch mở đầu cho cả Sáng & Tối
  for (const c of classified.filter((x) => x.isCleanser)) {
    const slot: RoutineSlotItem = {
      itemId: c.item.id,
      name: c.item.name,
      roleNote: "Bước 1: Làm sạch dịu nhẹ",
    };
    morningSteps.push(slot);
    evenNightSteps.push(slot);
    oddNightSteps.push(slot);
    sundayRecoverySteps.push(slot);
  }

  // 2. Xếp Vitamin C vào BUỔI SÁNG (tách khỏi Retinoid & Acid buổi tối)
  for (const c of classified.filter((x) => x.hasVitaminC)) {
    morningSteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: "Chống oxy hóa & tăng hiệu quả kem chống nắng ban ngày",
    });
  }
  if (anyVitC && (anyRetinoid || anyAcid || anyBpo)) {
    resolvedConflicts.push(
      "⚡ Đã đẩy Vitamin C sang Buổi Sáng để không đụng độ pH hoặc oxy hóa với Retinol / AHA-BHA / Benzoyl Peroxide vào buổi tối."
    );
  }

  // 3. Xếp Retinoid vào BUỔI TỐI NGÀY CHẴN (T2 - T4 - T6)
  for (const c of classified.filter((x) => x.hasRetinoid)) {
    evenNightSteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: "Hoạt chất tái tạo ban đêm (chỉ bôi buổi tối, tránh ánh sáng)",
    });
  }

  // 4. Xếp AHA/BHA hoặc Benzoyl Peroxide vào BUỔI TỐI NGÀY LẺ (T3 - T5 - T7)
  for (const c of classified.filter(
    (x) => x.hasExfoliantAcid || x.hasBenzoylPeroxide
  )) {
    oddNightSteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: c.hasBenzoylPeroxide
        ? "Đặc trị mụn (tách ngày với Retinol để không làm mất tác dụng Retinol)"
        : "Tẩy tế bào chết hóa học (tách ngày với Retinol để tránh bong tróc)",
    });
  }

  if (anyRetinoid && anyAcid) {
    resolvedConflicts.push(
      "⚡ Đã tách lịch Chẵn / Lẻ: Tối T2-4-6 dùng Retinoid, Tối T3-5-7 dùng AHA/BHA để bảo vệ hàng rào ẩm của da."
    );
  }
  if (anyRetinoid && anyBpo) {
    resolvedConflicts.push(
      "⚡ Đã tách riêng Benzoyl Peroxide sang Tối Ngày Lẻ vì BPO làm oxy hóa phân hủy Tretinoin/Retinol nếu bôi chồng cùng lúc."
    );
  }

  // 5. Peptide Đồng (nếu có): tránh dùng chung buổi với Vitamin C & Acid
  for (const c of classified.filter((x) => x.hasCopperPeptide)) {
    sundayRecoverySteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: "Phục hồi Peptide Đồng (tránh bôi chung Vitamin C & AHA/BHA)",
    });
    if (!anyVitC) {
      morningSteps.push({
        itemId: c.item.id,
        name: c.item.name,
        roleNote: "Serum Peptide phục hồi sáng",
      });
    }
  }
  if (anyCopper && (anyVitC || anyAcid)) {
    resolvedConflicts.push(
      "⚡ Đã tách Peptide Đồng khỏi khung giờ dùng Vitamin C thuần và AHA/BHA để tránh ion đồng bị khử hoạt tính."
    );
  }

  // 6. Serum cấp ẩm / Kem dưỡng phục hồi (B5, HA, Ceramide, Rau má) dùng được mọi buổi khóa ẩm
  for (const c of classified.filter(
    (x) => x.isSoothingHydrator && !x.hasCopperPeptide
  )) {
    const note = c.isMoisturizer
      ? "Khóa ẩm & làm dịu hàng rào bảo vệ da"
      : "Cấp nước & phục hồi nền da";
    morningSteps.push({ itemId: c.item.id, name: c.item.name, roleNote: note });
    evenNightSteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: note,
    });
    oddNightSteps.push({ itemId: c.item.id, name: c.item.name, roleNote: note });
    sundayRecoverySteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: "Chủ đạo đêm nghỉ dưỡng phục hồi (Skin Cycling)",
    });
  }

  // Nếu không có AHA/BHA hay BPO ở tối lẻ thì tối lẻ dùng dưỡng phục hồi nhẹ nhàng hoặc Retinoid cách nhật
  if (!anyAcid && !anyBpo && oddNightSteps.length === 0 && anyRetinoid) {
    safetyTips.push(
      "Bạn không dùng AHA/BHA nên Tối Ngày Lẻ sẽ là đêm dưỡng ẩm phục hồi giúp da làm quen êm ái với Retinol."
    );
  }

  // 7. Kem chống nắng chốt cuối Buổi Sáng
  for (const c of classified.filter((x) => x.isSunscreen)) {
    morningSteps.push({
      itemId: c.item.id,
      name: c.item.name,
      roleNote: "Bước cuối Buổi Sáng: Bảo vệ da trước tia UV",
    });
  }

  if ((anyRetinoid || anyAcid) && !anySunscreen) {
    safetyTips.push(
      "⚠️ Tủ đồ hiện có hoạt chất nhạy sáng (Retinol / AHA-BHA) nhưng chưa thấy Kem Chống Nắng — hãy luôn bôi KCN SPF50+ mỗi sáng nhé!"
    );
  }

  return {
    morningSteps,
    evenNightSteps,
    oddNightSteps,
    sundayRecoverySteps,
    resolvedConflicts,
    safetyTips,
  };
}

/**
 * Tự động chia khung giờ uống Thực phẩm bổ sung / Vitamin trong ngày
 * để ngăn cản trở hấp thu chéo (Sắt vs Canxi, Kẽm liều cao vs Đồng/Sắt, Vitamin tan trong dầu...).
 */
export function resolveSupplementSchedule(
  allItems: ShelfItem[]
): SupplementSchedulePlan {
  const suppItems = allItems.filter((x) => x.category === "supplement");

  const earlyMorning: RoutineSlotItem[] = [];
  const afterBreakfast: RoutineSlotItem[] = [];
  const afterLunch: RoutineSlotItem[] = [];
  const evening: RoutineSlotItem[] = [];
  const absorptionWarnings: string[] = [];

  let hasIron = false;
  let hasCalcium = false;
  let hasZinc = false;
  let hasCopper = false;
  let hasMagnesium = false;

  for (const item of suppItems) {
    const text = `${item.name} ${item.ingredientsText}`.toLowerCase();
    const itemIron = hasAny(text, ["iron", "sắt", "ferrous", "ferric"]);
    const itemCalcium = hasAny(text, ["calcium", "canxi", "aquamin"]);
    const itemZinc = hasAny(text, ["zinc", "kẽm"]);
    const itemCopper = hasAny(text, ["copper", "đồng"]);
    const itemMagnesium = hasAny(text, ["magnesium", "magie"]);
    const itemFatSoluble = hasAny(text, [
      "omega",
      "dầu cá",
      "fish oil",
      "vitamin d",
      "vitamin k2",
      "vitamin e",
      "coq10",
    ]);
    const itemProbiotic = hasAny(text, [
      "probiotic",
      "men vi sinh",
      "lactobacillus",
      "bifidobacterium",
    ]);

    if (itemIron) hasIron = true;
    if (itemCalcium) hasCalcium = true;
    if (itemZinc) hasZinc = true;
    if (itemCopper) hasCopper = true;
    if (itemMagnesium) hasMagnesium = true;

    // Quy tắc phân khung giờ tối ưu sinh khả dụng:
    if (itemIron || itemProbiotic) {
      earlyMorning.push({
        itemId: item.id,
        name: item.name,
        roleNote: itemIron
          ? "Uống bụng đói / trước ăn sáng 30p (hấp thu tốt nhất cùng Vitamin C, tránh xa Canxi & Trà/Cà phê)"
          : "Men vi sinh uống lúc dạ dày ít axit trước ăn sáng",
      });
    } else if (itemCalcium) {
      // Nếu có Sắt lúc 07:00 sáng -> đẩy Canxi sang sau bữa trưa (hoặc bữa sáng muộn cách >= 3h)
      afterLunch.push({
        itemId: item.id,
        name: item.name,
        roleNote:
          "Uống sau ăn trưa (tách xa Sắt buổi sáng >= 3 tiếng, không uống tối muộn tránh lắng cặn thận)",
      });
    } else if (itemZinc) {
      // Kẽm uống lúc no để tránh buồn nôn dạ dày, tách khỏi Sắt sáng & Đồng tối
      afterBreakfast.push({
        itemId: item.id,
        name: item.name,
        roleNote:
          "Uống ngay sau ăn sáng no (tránh cồn ruột và tách xa viên Sắt / viên Đồng)",
      });
    } else if (itemMagnesium || itemCopper) {
      evening.push({
        itemId: item.id,
        name: item.name,
        roleNote: itemMagnesium
          ? "Uống sau bữa tối / trước ngủ 1 tiếng giúp thư giãn thần kinh & cơ bắp"
          : "Tách khung giờ tối cách xa viên Kẽm liều cao buổi sáng để không bị Kẽm ức chế hấp thu Đồng",
      });
    } else if (itemFatSoluble) {
      afterLunch.push({
        itemId: item.id,
        name: item.name,
        roleNote:
          "Nhóm tan trong dầu (D3/K2/Omega-3/E) — uống ngay trong bữa ăn có chất béo để hấp thu tối đa",
      });
    } else {
      afterBreakfast.push({
        itemId: item.id,
        name: item.name,
        roleNote: "Uống sau bữa ăn sáng với 1 cốc nước đầy",
      });
    }
  }

  if (hasIron && hasCalcium) {
    absorptionWarnings.push(
      "🚫 Sắt & Canxi cản trở hấp thu nhau mạnh tại ruột non: Hệ thống đã xếp Sắt vào Sáng Sớm (07:15) và dời Canxi sang Sau Ăn Trưa (12:30) cách nhau >4 tiếng!"
    );
  }
  if (hasZinc && hasCopper) {
    absorptionWarnings.push(
      "🚫 Kẽm liều cao ức chế hấp thu Đồng (dễ gây thiếu máu/mệt mỏi nếu uống chung): Đã tách Kẽm sang Sau Ăn Sáng (08:30) và Đồng sang Buổi Tối (19:30)!"
    );
  }
  if (hasZinc && hasIron) {
    absorptionWarnings.push(
      "⚠️ Sắt & Kẽm cạnh tranh kênh vận chuyển khoáng chất khi uống lúc đói cùng nhau: Đã tách Sắt trước ăn sáng và Kẽm sau ăn no."
    );
  }
  if (hasCalcium && hasMagnesium) {
    absorptionWarnings.push(
      "💡 Đã tách Canxi (Buổi trưa) và Magie (Buổi tối) giúp cơ thể hấp thu trọn vẹn cả hai khoáng chất và ngủ sâu giấc hơn."
    );
  }

  const rawSlots: SupplementTimeSlot[] = [
    {
      slotKey: "early_morning",
      timeLabel: "🌅 07:00 – 07:30 • Sáng Sớm (Trước Ăn)",
      subtitle: "Ưu tiên Sắt hữu cơ (+ Vitamin C) & Men vi sinh",
      items: earlyMorning,
    },
    {
      slotKey: "after_breakfast",
      timeLabel: "🍳 08:30 – 09:00 • Ngay Sau Bữa Sáng No",
      subtitle: "Ưu tiên Kẽm, Vitamin nhóm B & Multivitamin",
      items: afterBreakfast,
    },
    {
      slotKey: "after_lunch",
      timeLabel: "☀️ 12:30 – 13:00 • Ngay Sau Bữa Trưa",
      subtitle: "Ưu tiên Canxi, Vitamin D3-K2 & Omega-3 (cách xa Sắt buổi sáng)",
      items: afterLunch,
    },
    {
      slotKey: "evening",
      timeLabel: "🌙 19:30 – 21:00 • Sau Ăn Tối / Trước Ngủ",
      subtitle: "Ưu tiên Magie thư giãn & Đồng (cách xa Kẽm buổi sáng)",
      items: evening,
    },
  ];
  const slots = rawSlots.filter((s) => s.items.length > 0);

  return {
    slots,
    absorptionWarnings,
  };
}
