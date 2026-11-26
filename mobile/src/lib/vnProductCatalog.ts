import { NutritionFactsData } from "../types/safescan";

export interface VnCatalogProduct {
  id: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  emoji: string;
  ingredientsText: string;
  nutritionFacts?: NutritionFactsData;
}

/**
 * Kho dữ liệu các sản phẩm Thực phẩm, Sữa & Mỹ phẩm phổ biến hàng đầu tại Việt Nam
 * cho phép tra cứu Offline tức thì theo Tên hoặc Mã Vạch không cần mạng.
 */
export const VN_POPULAR_PRODUCTS: VnCatalogProduct[] = [
  {
    id: "vn-vinamilk-fresh",
    barcode: "8934673100106",
    name: "Sữa Tươi Tiệt Trùng Vinamilk 100% Có Đường",
    brand: "Vinamilk",
    category: "Sữa & Chế phẩm sữa",
    emoji: "🥛",
    ingredientsText:
      "Sữa bò tươi (95.9%), Đường tinh luyện (3.8%), Chất ổn định (INS 471, INS 407, INS 412), Hương liệu tổng hợp dùng cho thực phẩm, Vitamin D3, Vitamin A.",
    nutritionFacts: {
      basis_label: "Trên 100ml",
      energy_kcal: 73,
      sugars_g: 7.8,
      sodium_mg: 48,
      saturated_fat_g: 2.1,
      protein_g: 3.0,
      is_liquid: true,
    },
  },
  {
    id: "vn-th-unsweetened",
    barcode: "8935217400018",
    name: "Sữa Tươi Tiệt Trùng TH True MILK Nguyên Chất (Không Đường)",
    brand: "TH True MILK",
    category: "Sữa & Chế phẩm sữa",
    emoji: "🐄",
    ingredientsText:
      "Hoàn toàn từ sữa bò tươi sạch (99.7%), Chất ổn định (INS 471, INS 418).",
    nutritionFacts: {
      basis_label: "Trên 100ml",
      energy_kcal: 60,
      sugars_g: 4.1,
      sodium_mg: 45,
      saturated_fat_g: 2.0,
      protein_g: 3.1,
      is_liquid: true,
    },
  },
  {
    id: "vn-haohao-shrimp",
    barcode: "8934563138165",
    name: "Mì Ăn Liền Hảo Hảo Tôm Chua Cay",
    brand: "Acecook Việt Nam",
    category: "Thực phẩm ăn liền",
    emoji: "🍜",
    ingredientsText:
      "Bột mì (Wheat Gluten), Dầu thực vật, Muối ăn, Đường kính, Bột tôm (Shrimp 2.5%), Nước mắm, Chất điều vị (Monosodium Glutamate INS 621, INS 627, INS 631), Phẩm màu tổng hợp (Tartrazine INS 102, Sunset Yellow INS 110).",
    nutritionFacts: {
      basis_label: "Trên 100g",
      energy_kcal: 430,
      sugars_g: 4.2,
      sodium_mg: 2150,
      saturated_fat_g: 8.2,
      protein_g: 9.2,
      is_liquid: false,
    },
  },
  {
    id: "vn-chocopie-orion",
    barcode: "8936036020016",
    name: "Bánh ChocoPie Orion Truyền Thống",
    brand: "Orion",
    category: "Bánh kẹo đóng gói",
    emoji: "🍫",
    ingredientsText:
      "Bột mì, Đường mía, Glucose Syrup, Chất béo thực vật, Bột ca cao, Sữa bột nguyên kem (Milk Powder), Đạm sữa (Casein), Trứng gà (Whole Egg), Lecithin đậu nành, Muối ăn, Hương vani tổng hợp.",
    nutritionFacts: {
      basis_label: "Trên 100g",
      energy_kcal: 440,
      sugars_g: 36.4,
      sodium_mg: 230,
      saturated_fat_g: 11.5,
      protein_g: 4.5,
      is_liquid: false,
    },
  },
  {
    id: "vn-honey-lemon-tea",
    barcode: "8934588012112",
    name: "Trà Mật Ong Chanh Đóng Chai",
    brand: "Đồ uống giải khát",
    category: "Nước giải khát",
    emoji: "🍯",
    ingredientsText:
      "Nước tinh khiết, Đường mía, Mật ong tự nhiên (Honey 1.5%), Chiết xuất trà xanh (Caffeine), Nước cốt chanh, Chất bảo quản (INS 211), Hương chanh tổng hợp.",
    nutritionFacts: {
      basis_label: "Trên 100ml",
      energy_kcal: 46,
      sugars_g: 11.2,
      sodium_mg: 25,
      saturated_fat_g: 0,
      is_liquid: true,
    },
  },
  {
    id: "vn-redbull-energy",
    barcode: "8935001711023",
    name: "Nước Tăng Lực Bò Húc (Red Bull)",
    brand: "Red Bull",
    category: "Đồ uống tăng lực",
    emoji: "⚡",
    ingredientsText:
      "Nước, Đường kính (Sucrose), Taurine (1000mg), Caffeine, Inositol, Vitamin B3, Vitamin B5, Vitamin B6, Vitamin B12, Phẩm màu nhân tạo (Tartrazine INS 102, Ponceau 4R INS 124).",
    nutritionFacts: {
      basis_label: "Trên 100ml",
      energy_kcal: 65,
      sugars_g: 15.6,
      sodium_mg: 80,
      saturated_fat_g: 0,
      is_liquid: true,
    },
  },
  {
    id: "vn-dried-apricot-sulfite",
    barcode: "8938505112095",
    name: "Trái Cây Sấy Dẻo Nhập Khẩu",
    brand: "Thực phẩm sấy khô",
    category: "Đồ ăn vặt",
    emoji: "🍑",
    ingredientsText:
      "Mơ tươi sấy dẻo (94%), Đường tinh luyện, Chất bảo quản chống oxy hóa màu Sodium Metabisulfite (INS 223 / Sulfur Dioxide INS 220).",
    nutritionFacts: {
      basis_label: "Trên 100g",
      energy_kcal: 280,
      sugars_g: 53.0,
      sodium_mg: 18,
      saturated_fat_g: 0.1,
      is_liquid: false,
    },
  },
  {
    id: "vn-bioderma-sensibio",
    barcode: "3401395376706",
    name: "Nước Tẩy Trang Bioderma Sensibio H2O (Nắp Hồng)",
    brand: "Bioderma",
    category: "Dược mỹ phẩm làm sạch",
    emoji: "💧",
    ingredientsText:
      "Water (Aqua), PEG-6 Caprylic/Capric Glycerides, Fructooligosaccharides, Mannitol, Xylitol, Rhamnose, Cucumis Sativus (Cucumber) Fruit Extract, Propylene Glycol, Cetrimonium Bromide, Disodium EDTA.",
  },
  {
    id: "vn-cetaphil-gentle",
    barcode: "3499320013192",
    name: "Sữa Rửa Mặt Dịu Nhẹ Cetaphil Gentle Skin Cleanser (Công thức mới)",
    brand: "Cetaphil",
    category: "Sữa rửa mặt dịu nhẹ",
    emoji: "🫧",
    ingredientsText:
      "Aqua, Glycerin, Cetearyl Alcohol, Panthenol (Vitamin B5), Niacinamide (Vitamin B3), Pantolactone, Xanthan Gum, Sodium Cocoyl Isethionate, Sodium Benzoate, Citric Acid.",
  },
  {
    id: "vn-laroche-cicaplast-b5",
    barcode: "3337875816809",
    name: "Kem Dưỡng Phục Hồi La Roche-Posay Cicaplast Baume B5+",
    brand: "La Roche-Posay",
    category: "Kem dưỡng phục hồi da",
    emoji: "🩹",
    ingredientsText:
      "Aqua, Hydrogenated Polyisobutene, Dimethicone, Glycerin, Butyrospermum Parkii Butter (Shea Butter), Panthenol (5%), Propanediol, Butylene Glycol, Cetyl PEG/PPG-10/1 Dimethicone, Madecassoside, Centella Asiatica Leaf Extract, Zinc Gluconate.",
  },
  {
    id: "vn-paulas-choice-bha",
    barcode: "655439020107",
    name: "Dung Dịch Loại Bỏ Tế Bào Chết Paula's Choice 2% BHA Liquid",
    brand: "Paula's Choice",
    category: "Treatment đặc trị mụn",
    emoji: "🧪",
    ingredientsText:
      "Water, Methylpropanediol, Butylene Glycol, Salicylic Acid (2%), Polysorbate 20, Camellia Oleifera (Green Tea) Leaf Extract, Sodium Hydroxide, Tetrasodium EDTA.",
  },
  {
    id: "vn-obagi-retinol-1",
    barcode: "362032070452",
    name: "Kem Chống Lão Hóa Trị Mụn Obagi 360 Retinol 1.0%",
    brand: "Obagi Medical",
    category: "Dược mỹ phẩm đặc trị",
    emoji: "✨",
    ingredientsText:
      "Water, Caprylic/Capric Triglyceride, Glyceryl Stearate, Cyclopentasiloxane, Butylene Glycol, Stearic Acid, Polysorbate 60, Butyrospermum Parkii (Shea) Butter, Glycerin, Stearyl Alcohol, Retinol (1.0%), Bisabolol, Tocopheryl Acetate, Chamomilla Recutita Extract.",
  },
];

export function findCatalogByBarcode(
  barcode: string
): VnCatalogProduct | undefined {
  const clean = barcode.replace(/[^\d]/g, "").trim();
  if (!clean) return undefined;
  return VN_POPULAR_PRODUCTS.find((item) => item.barcode === clean);
}

export function searchCatalogByKeyword(query: string): VnCatalogProduct[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return VN_POPULAR_PRODUCTS;

  return VN_POPULAR_PRODUCTS.filter(
    (item) =>
      item.name.toLowerCase().includes(clean) ||
      item.brand.toLowerCase().includes(clean) ||
      item.category.toLowerCase().includes(clean) ||
      item.barcode.includes(clean)
  );
}
