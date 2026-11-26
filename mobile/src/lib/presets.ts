import { NutritionFactsData, UserProfile } from "../types/safescan";

export const DEFAULT_PROFILES: UserProfile[] = [
  {
    id: "p1",
    name: "Bản thân (Skincare & Thai kỳ)",
    avatar: "🤰",
    conditions: ["Đang mang thai tuần 12", "Da nhạy cảm, dễ lên mụn"],
    active_ingredients: ["Tretinoin 0.05% (buổi tối)", "BHA 2% (2 lần/tuần)"],
    allergies: ["Cồn khô (Alcohol Denat)", "Hương liệu nhân tạo"],
  },
  {
    id: "p2",
    name: "Bé Bi (Ăn uống)",
    avatar: "👶",
    conditions: ["Dị ứng đạm sữa bò", "Bất dung nạp Lactose"],
    active_ingredients: [],
    allergies: ["Whey Protein", "Milk Powder", "Casein"],
  },
  {
    id: "p3",
    name: "Ông xã (Dị ứng & Tập gym)",
    avatar: "🧑",
    conditions: ["Cơ địa dị ứng hải sản"],
    active_ingredients: ["Benzoyl Peroxide 2.5%"],
    allergies: ["Tôm, Cua, Giáp xác (Shellfish)", "Đậu phộng (Peanuts)"],
  },
];

export const AVATAR_OPTIONS = ["🤰", "👩", "🧑", "👶", "👧", "👦", "👵", "👴", "💚"];

export const CONDITION_CHIPS = [
  "Đang bầu (Mang thai)",
  "Đang cho con bú",
  "Trẻ dưới 1 tuổi (Kỵ mật ong/muối)",
  "Trẻ nhỏ 1 - 3 tuổi",
  "Thiếu men G6PD",
  "Da nhạy cảm, dễ kích ứng",
  "Da dầu, mụn ẩn / Mụn nấm Malassezia",
  "Viêm da cơ địa / Chàm",
  "Dị ứng đạm sữa bò",
  "Bất dung nạp Lactose",
  "Hen suyễn (Nhạy cảm Sulfite)",
  "Tiểu đường thai kỳ (Kiểm soát đường huyết)",
  "Tiểu đường / Kiêng đường tinh luyện",
  "Cao huyết áp / Ăn nhạt (Kiêng muối)",
  "Mỡ máu cao / Tim mạch",
  "Bệnh Gout (Tăng Acid Uric)",
];

export const ACTIVE_INGREDIENT_CHIPS = [
  "Retinol / Tretinoin",
  "BHA 2% (Salicylic Acid)",
  "AHA (Glycolic / Lactic Acid)",
  "Vitamin C nồng độ cao",
  "Benzoyl Peroxide",
  "Azelaic Acid",
  "Niacinamide 10%+",
  "Adapalene (Differin)",
  "Hydroquinone / Arbutin",
];

export const ALLERGY_CHIPS = [
  "Dị ứng đậu phộng (Peanuts)",
  "Dị ứng hạt cây (Tree Nuts)",
  "Dị ứng hải sản / Giáp xác",
  "Whey Protein / Casein / Sữa bò",
  "Gluten / Lúa mì",
  "Đậu nành (Soy)",
  "Trứng (Egg)",
  "Mè / Vừng (Sesame)",
  "Bột ngọt / Mì chính (MSG / E621)",
  "Cồn khô (Alcohol Denat)",
  "Hương liệu nhân tạo (Fragrance)",
  "Paraben",
  "Tinh dầu (Essential Oils)",
  "Chất tạo ngọt nhân tạo",
  "Phẩm màu tổng hợp",
];

export interface DemoProductSample {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  category: string;
  ingredientsText: string;
  ingredientsList: string[];
  nutritionFacts?: NutritionFactsData;
  accentColor: string;
  iconEmoji: string;
}

export const DEMO_SAMPLES: DemoProductSample[] = [
  {
    id: "demo-serum-bha-retinol",
    title: "Serum Tái Tạo Da BHA 2% + Retinol",
    subtitle: "Mỹ phẩm đặc trị mụn & lỗ chân lông",
    badge: "Thử xung đột Thai kỳ & Skincare",
    category: "Mỹ phẩm chăm sóc da",
    ingredientsText:
      "INGREDIENTS: Aqua, Alcohol Denat., Salicylic Acid (2.0%), Retinol (0.5%), Glycolic Acid (5%), Propylene Glycol, Parfum (Fragrance), Phenoxyethanol.",
    ingredientsList: [
      "Aqua",
      "Alcohol Denat.",
      "Salicylic Acid (2.0%)",
      "Retinol (0.5%)",
      "Glycolic Acid (5%)",
      "Propylene Glycol",
      "Parfum (Fragrance)",
      "Phenoxyethanol",
    ],
    accentColor: "#e11d48",
    iconEmoji: "🧴",
  },
  {
    id: "demo-biscuit-whey",
    title: "Bánh Quy Dinh Dưỡng Phô Mai Bơ Sữa",
    subtitle: "Thực phẩm đóng gói cho gia đình",
    badge: "Thử dị ứng Sữa bò & Đậu phộng",
    category: "Thực phẩm đóng hộp",
    ingredientsText:
      "THÀNH PHẦN: Bột mì (Gluten), Bơ lạt, Sữa bột nguyên kem (Milk Powder 12%), Đạm Whey cô đặc (Whey Protein), Casein, Bơ đậu phộng (2%), Đường mía, Hương vani tổng hợp.",
    ingredientsList: [
      "Bột mì (Gluten)",
      "Bơ lạt",
      "Sữa bột nguyên kem (Milk Powder 12%)",
      "Whey Protein",
      "Casein",
      "Bơ đậu phộng (Peanuts 2%)",
      "Đường mía",
      "Hương vani tổng hợp",
    ],
    nutritionFacts: {
      basis_label: "Trên 100g",
      energy_kcal: 485,
      sugars_g: 24.5,
      sodium_mg: 460,
      saturated_fat_g: 9.2,
      protein_g: 6.4,
      is_liquid: false,
    },
    accentColor: "#d97706",
    iconEmoji: "🍪",
  },
  {
    id: "demo-ceramide-cream",
    title: "Kem Dưỡng Phục Hồi Ceramide & B5",
    subtitle: "Không cồn khô, không hương liệu, lành tính",
    badge: "Thử sản phẩm An toàn (Xanh)",
    category: "Dược mỹ phẩm phục hồi",
    ingredientsText:
      "INGREDIENTS: Water, Glycerin, Panthenol (Vitamin B5 5%), Ceramide NP, Ceramide AP, Centella Asiatica Extract, Sodium Hyaluronate, Squalane, Cetearyl Alcohol.",
    ingredientsList: [
      "Water",
      "Glycerin",
      "Panthenol (Vitamin B5 5%)",
      "Ceramide NP",
      "Ceramide AP",
      "Centella Asiatica Extract",
      "Sodium Hyaluronate",
      "Squalane",
      "Cetearyl Alcohol (Cồn béo dưỡng ẩm)",
    ],
    accentColor: "#059669",
    iconEmoji: "🌿",
  },
];
