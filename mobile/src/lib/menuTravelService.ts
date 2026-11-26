import {
  DishProfileWarning,
  MenuDishAnalysis,
  MenuScanResponse,
  ScanStatus,
  TravelLanguageCode,
  UserProfile,
} from "../types/safescan";
import { DEFAULT_GEMINI_MODEL } from "./geminiService";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_REQUEST_TIMEOUT_MS,
  fetchWithTimeoutAndRetry,
  isScanCancelledError,
} from "./networkResilience";
import { analyzeIngredientsOffline } from "./offlineDictionary";
import { extractJsonObject } from "./responseSanitizer";

export interface CulinaryDishTemplate {
  id: string;
  aliases: string[];
  originalName: string;
  vietnameseName: string;
  descriptionVi: string;
  cuisine: string;
  hiddenRisksDisplay: string[];
  syntheticIngredientsForCheck: string;
  rawFoodPregnancyDanger?: string;
  orderTip: string;
}

/**
 * Kho tri thức Công Thức Nấu Ăn Ẩn (Hidden Culinary Ingredients) cho các món đặc trưng
 * khi đi ăn nhà hàng & du lịch Thái Lan, Nhật Bản, Hàn Quốc, Trung Hoa, Indo & Âu.
 */
export const CULINARY_DISH_DATABASE: CulinaryDishTemplate[] = [
  // === ĐÔNG NAM Á: THÁI LAN & INDONESIA ===
  {
    id: "dish-gado-gado",
    aliases: ["gado-gado", "gado gado", "salad indo", "sốt đậu phộng"],
    originalName: "Gado-Gado (Salad Sốt Đậu Phộng Indonesia)",
    vietnameseName: "Rau củ trộn trứng & đậu phụ rưới sốt đậu phộng truyền thống",
    descriptionVi: "Món salad nổi tiếng Đông Nam Á dùng xốt đặc sệt nghiền từ lạc rang.",
    cuisine: "Đông Nam Á / Thái - Indo 🌴",
    hiddenRisksDisplay: [
      "Đậu phộng (lạc) nghiền đậm đặc trong nước xốt",
      "Trứng luộc & Đậu phụ (Đậu nành)",
      "Mắm tôm / Terasi ẩn trong cốt sốt",
    ],
    syntheticIngredientsForCheck:
      "Đậu phộng (Peanuts), Lòng trắng trứng (Egg), Đậu nành (Soy), Tôm giáp xác (Shrimp paste), Đường mía",
    orderTip:
      "Không nên gọi nếu dị ứng đậu phộng hoặc hải sản vì cốt xốt nấu sẵn từ lạc rang và mắm ruốc.",
  },
  {
    id: "dish-pad-thai",
    aliases: ["pad thai", "phad thai", "ผัดไทย", "hủ tiếu xào thái"],
    originalName: "ผัดไทยกุ้งสด (Pad Thai Goong Sod)",
    vietnameseName: "Phở xào chua ngọt kiểu Thái với tôm tươi",
    descriptionVi: "Bánh phở gạo xào sốt me, tôm, trứng, đậu phụ và rắc đậu phộng giã.",
    cuisine: "Thái Lan 🇹🇭",
    hiddenRisksDisplay: [
      "Đậu phộng rang giã nhuyễn rắc trên mặt & trộn trong chảo",
      "Tôm tươi & Tôm khô nhỏ xào chung từ đầu",
      "Trứng, Đậu phụ & Nước mắm cá",
    ],
    syntheticIngredientsForCheck:
      "Đậu phộng (Peanuts), Tôm (Shrimp Shellfish), Trứng (Egg), Đậu nành (Soy), Nước mắm, Đường mía",
    orderTip:
      "Nếu chỉ kiêng lạc nhẹ có thể dặn 'Mai sai thua' (Không bỏ đậu phộng), nhưng chảo xào chung dễ dính vết lạc và tôm khô.",
  },
  {
    id: "dish-tom-yum-kung",
    aliases: ["tom yum", "tomyum", "ต้มยำกุ้ง", "canh chua thái"],
    originalName: "ต้มยำกุ้งน้ำข้น (Tom Yum Kung Nam Khon)",
    vietnameseName: "Canh chua cay Tom Yum tôm cốt béo",
    descriptionVi: "Súp chua cay nấu sả riềng lá chanh, sa tế ớt Thái và sữa đặc/sữa tươi.",
    cuisine: "Thái Lan 🇹🇭",
    hiddenRisksDisplay: [
      "Tôm & Nước hầm đầu tôm (Giáp xác)",
      "Bản 'Nam Khon' luôn pha Sữa đặc / Sữa tươi không đường (Đạm sữa bò)",
      "Tương ớt Nam Prik Pao có tôm khô xay & dầu đậu nành",
    ],
    syntheticIngredientsForCheck:
      "Tôm (Shrimp Shellfish), Sữa đặc Milk Powder Whey Lactose, Nước mắm, Đậu nành (Soy), Chất điều vị INS 621",
    orderTip:
      "Nếu dị ứng sữa bò nhưng ăn được tôm, hãy gọi bản nước trong 'Tom Yum Nam Sai' (không pha sữa bò).",
  },
  {
    id: "dish-mango-sticky-rice",
    aliases: ["khao niao mamuang", "xôi xoài", "ข้าวเหนียวมะม่วง", "mango sticky rice"],
    originalName: "ข้าวเหนียวมะม่วง (Khao Niao Mamuang)",
    vietnameseName: "Xôi xoài cốt dừa Thái Lan",
    descriptionVi: "Nếp dẻo nấu nước cốt dừa thực vật ăn kèm xoài chín và đậu xanh cà.",
    cuisine: "Thái Lan 🇹🇭",
    hiddenRisksDisplay: [
      "Dùng Nước cốt dừa thực vật (KHÔNG chứa sữa bò/Lactose)",
      "Lượng đường tinh luyện & tinh bột nếp khá cao",
    ],
    syntheticIngredientsForCheck:
      "Gạo nếp, Nước cốt dừa (Coconut Milk), Đường mía, Muối ăn",
    orderTip:
      "Món tráng miệng AN TOÀN cho người dị ứng đạm sữa bò, bất dung nạp Lactose và dị ứng Gluten!",
  },

  // === NHẬT BẢN ===
  {
    id: "dish-teriyaki-unagi",
    aliases: ["teriyaki", "unagi", "sukiyaki", "照り焼き", "うなぎ", "すき焼き", "gà sốt teriyaki", "lươn nướng nhật"],
    originalName: "鶏の照り焼き / うな重 (Chicken Teriyaki / Unagi)",
    vietnameseName: "Thịt gà hoặc Lươn nướng xốt Teriyaki ngọt truyền thống Nhật",
    descriptionVi: "Nướng phết xốt nấu từ nước tương Shoyu, rượu ngọt Mirin và rượu Sake.",
    cuisine: "Nhật Bản 🇯🇵",
    hiddenRisksDisplay: [
      "Xốt truyền thống chứa Rượu Mirin & Rượu Sake (cồn nấu ăn có thể chưa bay hơi hết)",
      "Nước tương Nhật (Shoyu) lên men từ Đậu nành + Lúa mì (chứa Gluten)",
      "Lượng đường & muối Natri cao",
    ],
    syntheticIngredientsForCheck:
      "Rượu vang cồn thực phẩm, Bột mì (Wheat Gluten), Đậu nành (Soy), Đường mía, Nước tương",
    orderTip:
      "Mẹ bầu & người kiêng Gluten nên chuyển sang gọi món nướng muối 'Shio-yaki' (chỉ ướp muối nguyên bản, không phết xốt Mirin/Shoyu).",
  },
  {
    id: "dish-sashimi-sushi",
    aliases: ["sashimi", "sushi", "nigiri", "刺身", "寿司", "cá sống", "hải sản sống"],
    originalName: "お刺身盛り合わせ / 握り寿司 (Assorted Sashimi & Sushi)",
    vietnameseName: "Hải sản tươi sống cắt lát & Cơm nắm Sushi",
    descriptionVi: "Cá hồi, cá ngừ, tôm ngọt, bạch tuộc tươi sống chưa qua gia nhiệt.",
    cuisine: "Nhật Bản 🇯🇵",
    hiddenRisksDisplay: [
      "Hải sản sống chưa nấu chín (nguy cơ nhiễm khuẩn Listeria & ký sinh trùng cho mẹ bầu/trẻ nhỏ!)",
      "Có thể gồm Tôm / Cua / Mực sống",
      "Cơm Sushi trộn giấm pha đường & muối",
    ],
    syntheticIngredientsForCheck:
      "Tôm cua mực hải sản (Shellfish), Đường mía, Muối ăn",
    rawFoodPregnancyDanger:
      "Thực phẩm tươi sống chưa nấu chín (cá sống Sashimi/Sushi) có nguy cơ nhiễm khuẩn Listeria & ký sinh trùng — chống chỉ định cho mẹ bầu và trẻ nhỏ!",
    orderTip:
      "Mẹ bầu nên gọi Sushi lươn chín, tôm luộc (Ebi), thanh cua chín hoặc đồ nướng/lẩu chín kỹ.",
  },
  {
    id: "dish-tempura",
    aliases: ["tempura", "天ぷら", "tôm chiên tempura", "rau củ tempura"],
    originalName: "海老と野菜の天ぷら (Ebi & Yasai Tempura)",
    vietnameseName: "Tôm và rau củ tẩm bột chiên giòn Tempura",
    descriptionVi: "Tẩm hỗn hợp bột mì lạnh pha trứng gà rồi chiên trong dầu mè/dầu thực vật.",
    cuisine: "Nhật Bản 🇯🇵",
    hiddenRisksDisplay: [
      "Lớp vỏ áo chứa Bột mì (Gluten) và Trứng gà (Egg)",
      "Nhiều nhà hàng Nhật pha Dầu mè (Sesame Oil) vào chảo chiên",
      "Chiên chung chảo với Tôm (nguy cơ nhiễm chéo giáp xác)",
    ],
    syntheticIngredientsForCheck:
      "Bột mì (Wheat Gluten), Lòng đỏ trứng (Egg), Dầu mè (Sesame), Tôm (Shrimp Shellfish)",
    orderTip:
      "Người dị ứng tôm không nên ăn cả rau củ Tempura vì nhà hàng luôn chiên chung một chảo dầu với tôm.",
  },
  {
    id: "dish-shio-salmon-rice",
    aliases: ["sake shioyaki", "cá hồi nướng muối", "鮭の塩焼き", "cơm cá hồi nướng"],
    originalName: "鮭の塩焼き定食 (Sake Shioyaki Teishoku)",
    vietnameseName: "Cơm cá hồi nướng muối chín kỹ kiểu Nhật",
    descriptionVi: "Phi lê cá hồi nướng chín với chút muối biển, ăn kèm cơm trắng Nhật.",
    cuisine: "Nhật Bản 🇯🇵",
    hiddenRisksDisplay: [
      "Không dùng xốt Mirin, không bột mì Gluten, không sữa bò, không đậu phộng",
      "Lưu ý chén súp Miso đi kèm có Đậu nành",
    ],
    syntheticIngredientsForCheck: "Cá hồi chín, Gạo trắng",
    orderTip:
      "Lựa chọn RẤT AN TOÀN tại nhà hàng Nhật cho mẹ bầu (đã nướng chín kỹ, ít thủy ngân) và người dị ứng sữa/Gluten/hạt!",
  },

  // === HÀN QUỐC ===
  {
    id: "dish-kimchi-jjigae",
    aliases: ["kimchi", "kimchi jjigae", "김치찌개", "canh kim chi", "lẩu kim chi"],
    originalName: "김치찌개 (Kimchi Jjigae)",
    vietnameseName: "Canh Kim Chi đậu phụ thịt heo hầm cay",
    descriptionVi: "Canh hầm từ kim chi muối lên men, thịt ba chỉ, đậu phụ và ớt bột Hàn Quốc.",
    cuisine: "Hàn Quốc 🇰🇷",
    hiddenRisksDisplay: [
      "CẢNH BÁO ẨN: Kim chi truyền thống Hàn Quốc luôn muối bằng Mắm tép biển (Saeujeot) & Nước mắm cá cơm!",
      "Nước dùng hầm từ cá cơm khô, chứa Đậu phụ (Đậu nành) và lượng Muối cao",
    ],
    syntheticIngredientsForCheck:
      "Tôm tép giáp xác (Shrimp Shellfish), Cá cơm, Nước mắm, Đậu nành (Soy), Muối ăn",
    orderTip:
      "Người dị ứng tôm/giáp xác cần hỏi rõ nhà hàng có dùng kim chi thuần chay (Vegan Kimchi không mắm tép) hay không.",
  },
  {
    id: "dish-jajangmyeon",
    aliases: ["jajangmyeon", "mì tương đen", "짜장면"],
    originalName: "짜장면 (Jajangmyeon)",
    vietnameseName: "Mì tương đen Hàn Quốc",
    descriptionVi: "Sợi mì lúa mì tươi trộn sốt đậu đen lên men Chunjang xào thịt và hành tây.",
    cuisine: "Hàn Quốc 🇰🇷",
    hiddenRisksDisplay: [
      "Sợi mì và tương đen Chunjang chứa nhiều Bột mì (Gluten) & Đậu nành",
      "Thường nêm Bột ngọt (MSG / INS 621) và đường tinh luyện",
    ],
    syntheticIngredientsForCheck:
      "Bột mì (Wheat Gluten), Đậu nành (Soy), Chất điều vị INS 621, Đường kính, Muối ăn",
    orderTip:
      "Không phù hợp cho người bất dung nạp Gluten hoặc dị ứng đậu nành.",
  },
  {
    id: "dish-bibimbap",
    aliases: ["bibimbap", "cơm trộn hàn quốc", "비빔밥"],
    originalName: "비빔밥 (Bibimbap)",
    vietnameseName: "Cơm trộn rau củ thịt bò kiểu Hàn",
    descriptionVi: "Cơm trắng, các loại rau xào, thịt bò, trứng ốp la lòng đào, dầu mè và tương ớt Gochujang.",
    cuisine: "Hàn Quốc 🇰🇷",
    hiddenRisksDisplay: [
      "Luôn rưới Dầu mè & Hạt vừng rang (Sesame)",
      "Trứng trên mặt thường để sống hoặc lòng đào (mẹ bầu cần dặn chiên chín kỹ!)",
      "Tương ớt Gochujang làm từ Đậu nành lên men + Lúa mì (Gluten)",
    ],
    syntheticIngredientsForCheck:
      "Hạt mè Dầu mè (Sesame), Lòng đỏ trứng (Egg), Đậu nành (Soy), Bột mì (Wheat Gluten)",
    rawFoodPregnancyDanger:
      "Cơm trộn Bibimbap truyền thống đặt lòng đỏ trứng sống/lòng đào — mẹ bầu cần dặn nhân viên chiên chín kỹ trứng (Well-done egg)!",
    orderTip:
      "Nếu kiêng Gluten/cay, có thể dặn để riêng tương ớt Gochujang và yêu cầu chiên trứng chín kỹ.",
  },

  // === TRUNG HOA & ĐÀI LOAN ===
  {
    id: "dish-dimsum-shumai-hargow",
    aliases: ["dimsum", "há cảo", "xíu mại", "har gow", "siu mai", "蝦餃", "燒賣"],
    originalName: "蝦餃 / 燒賣 (Har Gow & Siu Mai Dimsum)",
    vietnameseName: "Há cảo tôm & Xíu mại hấp lồng tre",
    descriptionVi: "Điểm tâm hấp nhân tôm tươi hoặc thịt heo trộn tôm quết dẻo.",
    cuisine: "Trung Hoa / Hồng Kông 🇭🇰",
    hiddenRisksDisplay: [
      "CẢNH BÁO ẨN: Xíu mại thịt heo tại nhà hàng Hoa gần như LUÔN quết chung Tôm tươi băm và Dầu mè!",
      "Vỏ xíu mại làm từ Bột mì + Trứng (Gluten & Egg); nêm Dầu hào (nhuyễn thể) và Bột ngọt (MSG)",
    ],
    syntheticIngredientsForCheck:
      "Tôm giáp xác (Shrimp Shellfish), Hàu (Oyster), Bột mì (Wheat Gluten), Trứng (Egg), Dầu mè (Sesame), Chất điều vị INS 621",
    orderTip:
      "Người dị ứng hải sản tuyệt đối cẩn thận với các món nhân thịt xay tại quán Dimsum vì rất hay trộn tôm để tạo độ giòn.",
  },
  {
    id: "dish-mapo-tofu",
    aliases: ["mapo tofu", "đậu phụ tứ xuyên", "麻婆豆腐"],
    originalName: "麻婆豆腐 (Mapo Tofu)",
    vietnameseName: "Đậu phụ sốt cay Tứ Xuyên",
    descriptionVi: "Đậu phụ non sốt thịt bằm, tương đậu cay Doubanjiang, tiêu Tứ Xuyên và dầu hào.",
    cuisine: "Trung Hoa 🇨🇳",
    hiddenRisksDisplay: [
      "Đậu phụ & Tương Doubanjiang chứa Đậu nành + Đậu tằm lên men (Fava Beans — CẤM KỴ THIẾU MEN G6PD!)",
      "Tương lên men có Lúa mì (Gluten), nêm Dầu hào & Bột ngọt",
    ],
    syntheticIngredientsForCheck:
      "Đậu tằm (Fava bean), Đậu nành (Soy), Bột mì (Wheat Gluten), Hàu (Oyster), Dầu mè (Sesame), Chất điều vị INS 621, Muối ăn",
    orderTip:
      "ĐẶC BIỆT LƯU Ý: Tương cay Tứ Xuyên (Doubanjiang) làm từ Đậu tằm (Broad/Fava beans) — tuyệt đối tránh cho trẻ/người thiếu men G6PD!",
  },

  // === ÂU / QUỐC TẾ ===
  {
    id: "dish-cream-soup",
    aliases: ["cream soup", "súp kem nấm", "súp bí đỏ kem", "mushroom soup", "clam chowder"],
    originalName: "Cream of Mushroom / Pumpkin Soup",
    vietnameseName: "Súp kem nấm / Súp bí đỏ béo kiểu Âu",
    descriptionVi: "Súp xay mịn nấu từ nền Roux (bơ xào bột mì) và kem sữa tươi Heavy Cream.",
    cuisine: "Âu / Quốc tế 🌍",
    hiddenRisksDisplay: [
      "Nền súp Âu hầu hết nấu bằng Bột mì xào Bơ (chứa Gluten & Đạm sữa bò)",
      "Pha nhiều Kem tươi Heavy Cream / Sữa tươi (chứa Lactose & Casein/Whey)",
    ],
    syntheticIngredientsForCheck:
      "Bột mì (Wheat Gluten), Bơ lạt Kem sữa Sữa tươi (Milk Powder Whey Casein Lactose), Muối ăn",
    orderTip:
      "Người dị ứng sữa bò hoặc kiêng Gluten rất dễ mắc bẫy món súp sệt kiểu Âu vì không nhìn thấy bột mì và kem sữa bằng mắt thường.",
  },
  {
    id: "dish-pesto-pasta",
    aliases: ["pesto", "mì ý sốt pesto", "pasta pesto"],
    originalName: "Spaghetti al Pesto Genovese",
    vietnameseName: "Mì Ý xốt lá húng tây Pesto xanh",
    descriptionVi: "Mì lúa mì trộn xốt xanh xay từ lá húng quế, hạt thông/hạt điều và phô mai.",
    cuisine: "Ý / Âu 🇮🇹",
    hiddenRisksDisplay: [
      "Xốt xanh Pesto luôn xay nhuyễn từ Hạt thông hoặc Hạt điều/Óc chó (Dị ứng Hạt cây!)",
      "Trộn nhiều Phô mai Parmesan (Đạm sữa bò) và sợi mì Lúa mì (Gluten)",
    ],
    syntheticIngredientsForCheck:
      "Hạt điều Hạnh nhân Tree Nuts, Phô mai (Cheese Milk Casein), Bột mì (Wheat Gluten)",
    orderTip:
      "Người dị ứng các loại hạt cần tránh sốt Pesto vì hạt đã xay mịn hòa lẫn vào màu xanh của lá húng.",
  },
  {
    id: "dish-tiramisu",
    aliases: ["tiramisu", "bánh tiramisu"],
    originalName: "Classic Italian Tiramisu",
    vietnameseName: "Bánh Tiramisu cà phê phô mai Ý",
    descriptionVi: "Bánh Sampa nhúng cà phê Espresso & rượu Rum, phủ kem trứng Mascarpone.",
    cuisine: "Ý / Âu 🇮🇹",
    hiddenRisksDisplay: [
      "Công thức chuẩn dùng Lòng đỏ trứng đánh sống (không nướng chín), Rượu Rum/Marsala và Caffeine đậm!",
      "Chứa Phô mai Mascarpone (Sữa bò), Bột mì (Gluten) và Đường cao",
    ],
    syntheticIngredientsForCheck:
      "Rượu vang cồn thực phẩm, Caffeine, Lòng đỏ trứng (Egg), Phô mai Kem sữa (Milk Lactose), Bột mì (Wheat Gluten), Đường kính",
    rawFoodPregnancyDanger:
      "Bánh Tiramisu truyền thống chứa trứng sống chưa tiệt trùng, rượu Rum và Caffeine — mẹ bầu và trẻ nhỏ không nên ăn!",
    orderTip:
      "Mẹ bầu nên chọn bánh nướng chín hoàn toàn hoặc trái cây tươi thay vì Tiramisu.",
  },
];

export interface SampleRestaurantMenu {
  id: string;
  title: string;
  subtitle: string;
  flag: string;
  dishIds: string[];
}

export const SAMPLE_RESTAURANT_MENUS: SampleRestaurantMenu[] = [
  {
    id: "menu-japan-tokyo",
    title: "Thực Đơn Quán Nhật Izakaya (Tokyo)",
    subtitle: "Gồm Sashimi, Gà Teriyaki Mirin, Tempura & Cơm Cá Hồi Nướng Muối",
    flag: "🇯🇵",
    dishIds: [
      "dish-sashimi-sushi",
      "dish-teriyaki-unagi",
      "dish-tempura",
      "dish-shio-salmon-rice",
    ],
  },
  {
    id: "menu-thailand-bangkok",
    title: "Thực Đơn Quán Thái - Đông Nam Á (Bangkok)",
    subtitle: "Gồm Pad Thai, Tom Yum Kung, Salad Gado-Gado & Xôi Xoài",
    flag: "🇹🇭",
    dishIds: [
      "dish-pad-thai",
      "dish-tom-yum-kung",
      "dish-gado-gado",
      "dish-mango-sticky-rice",
    ],
  },
  {
    id: "menu-korea-china",
    title: "Thực Đơn Hàn - Trung (Seoul & Đài Bắc)",
    subtitle: "Gồm Canh Kim Chi, Cơm Trộn Bibimbap, Há Cảo Dimsum & Đậu Phụ Tứ Xuyên",
    flag: "🇰🇷",
    dishIds: [
      "dish-kimchi-jjigae",
      "dish-bibimbap",
      "dish-dimsum-shumai-hargow",
      "dish-mapo-tofu",
    ],
  },
  {
    id: "menu-western-bistro",
    title: "Thực Đơn Nhà Hàng Âu Bistro",
    subtitle: "Gồm Súp Kem Nấm, Mì Ý Sốt Pesto Hạt & Bánh Tiramisu",
    flag: "🇮🇹",
    dishIds: ["dish-cream-soup", "dish-pesto-pasta", "dish-tiramisu"],
  },
];

function profileIsPregnantOrInfant(profile: UserProfile): boolean {
  const joined = profile.conditions.join(" | ").toLowerCase();
  return (
    joined.includes("thai") ||
    joined.includes("bầu") ||
    joined.includes("dưới 1 tuổi") ||
    joined.includes("dưới 3 tuổi") ||
    joined.includes("trẻ nhỏ")
  );
}

function evaluateDishTemplateForProfiles(
  tpl: CulinaryDishTemplate,
  profiles: UserProfile[]
): MenuDishAnalysis {
  const offlineRes = analyzeIngredientsOffline({
    rawIngredientsText: tpl.syntheticIngredientsForCheck,
    productName: tpl.vietnameseName,
    productCategory: tpl.cuisine,
    profiles,
  });

  const profile_warnings: DishProfileWarning[] = offlineRes.profile_results.map(
    (pr) => {
      const targetProfile = profiles.find((p) => p.id === pr.profile_id);
      let status: ScanStatus = pr.status;
      const reasons: string[] = pr.matched_substances.map(
        (m) => `${m.name}: ${m.reason}`
      );

      // Bổ sung kiểm tra đồ sống (Sashimi / Trứng sống Bibimbap / Tiramisu) cho mẹ bầu & trẻ nhỏ
      if (
        tpl.rawFoodPregnancyDanger &&
        targetProfile &&
        profileIsPregnantOrInfant(targetProfile)
      ) {
        status = "RED";
        reasons.unshift(tpl.rawFoodPregnancyDanger);
      }

      return {
        profile_id: pr.profile_id,
        profile_name: pr.profile_name,
        status,
        reason:
          reasons.length > 0
            ? reasons[0]
            : "Không phát hiện nguyên liệu nấu ẩn nào xung đột với hồ sơ này.",
      };
    }
  );

  const overall_status: ScanStatus = profile_warnings.some(
    (w) => w.status === "RED"
  )
    ? "RED"
    : profile_warnings.some((w) => w.status === "YELLOW")
    ? "YELLOW"
    : "GREEN";

  return {
    id: tpl.id,
    original_name: tpl.originalName,
    vietnamese_name: tpl.vietnameseName,
    description_vi: tpl.descriptionVi,
    cuisine: tpl.cuisine,
    overall_status,
    hidden_risks: tpl.hiddenRisksDisplay,
    order_tip: tpl.orderTip,
    profile_warnings,
  };
}

/**
 * Tra cứu thực đơn Offline theo danh sách ID mẫu hoặc từ khóa tên món ăn người dùng nhập/dán.
 */
export function analyzeMenuByDishQueryOrSample({
  queryText,
  sampleMenuId,
  profiles,
}: {
  queryText?: string;
  sampleMenuId?: string;
  profiles: UserProfile[];
}): MenuScanResponse {
  const t0 = Date.now();

  if (sampleMenuId) {
    const sample = SAMPLE_RESTAURANT_MENUS.find((m) => m.id === sampleMenuId);
    const templates = sample
      ? sample.dishIds
          .map((id) => CULINARY_DISH_DATABASE.find((d) => d.id === id))
          .filter((d): d is CulinaryDishTemplate => Boolean(d))
      : CULINARY_DISH_DATABASE.slice(0, 4);

    return {
      is_readable: true,
      restaurant_cuisine: sample?.title || "Thực đơn nhà hàng quốc tế",
      dishes: templates.map((tpl) =>
        evaluateDishTemplateForProfiles(tpl, profiles)
      ),
      duration_ms: Date.now() - t0,
      mode: "offline_culinary",
    };
  }

  const cleanQuery = (queryText || "").trim().toLowerCase();
  if (!cleanQuery) {
    return {
      is_readable: true,
      restaurant_cuisine: "Danh sách món ăn đặc trưng các nước",
      dishes: CULINARY_DISH_DATABASE.map((tpl) =>
        evaluateDishTemplateForProfiles(tpl, profiles)
      ),
      duration_ms: Date.now() - t0,
      mode: "offline_culinary",
    };
  }

  const matchedTemplates = CULINARY_DISH_DATABASE.filter(
    (tpl) =>
      tpl.originalName.toLowerCase().includes(cleanQuery) ||
      tpl.vietnameseName.toLowerCase().includes(cleanQuery) ||
      tpl.cuisine.toLowerCase().includes(cleanQuery) ||
      tpl.aliases.some(
        (al) => al.includes(cleanQuery) || cleanQuery.includes(al)
      )
  );

  if (matchedTemplates.length > 0) {
    return {
      is_readable: true,
      restaurant_cuisine: matchedTemplates[0].cuisine,
      dishes: matchedTemplates.map((tpl) =>
        evaluateDishTemplateForProfiles(tpl, profiles)
      ),
      duration_ms: Date.now() - t0,
      mode: "offline_culinary",
    };
  }

  // Nếu người dùng dán văn bản thực đơn tự do -> đối chiếu trực tiếp qua từ điển >220 chất
  const fallbackCheck = analyzeIngredientsOffline({
    rawIngredientsText: queryText || "",
    productName: queryText?.slice(0, 60) || "Món ăn tra cứu",
    profiles,
  });

  const warnings: DishProfileWarning[] = fallbackCheck.profile_results.map(
    (pr) => ({
      profile_id: pr.profile_id,
      profile_name: pr.profile_name,
      status: pr.status,
      reason:
        pr.matched_substances[0]?.reason || pr.main_reason,
    })
  );

  const overall: ScanStatus = warnings.some((w) => w.status === "RED")
    ? "RED"
    : warnings.some((w) => w.status === "YELLOW")
    ? "YELLOW"
    : "GREEN";

  return {
    is_readable: true,
    restaurant_cuisine: "Phân tích mô tả món ăn Offline",
    dishes: [
      {
        id: `custom_dish_${Date.now()}`,
        original_name: (queryText || "").slice(0, 80),
        vietnamese_name: "Món ăn từ nội dung bạn nhập",
        description_vi:
          "Đã quét từ khóa nguyên liệu trên mô tả bạn nhập; hãy hỏi thêm nhân viên phục vụ về nước xốt & gia vị hầm ẩn.",
        cuisine: "Tra cứu nhanh",
        overall_status: overall,
        hidden_risks: fallbackCheck.profile_results.flatMap((r) =>
          r.matched_substances.map((m) => m.name)
        ),
        order_tip:
          "Khi gọi món tại nhà hàng lạ, bạn nên mở 'Thẻ Báo Dị Ứng Cho Đầu Bếp' để nhân viên kiểm tra cốt súp/nước xốt.",
        profile_warnings: warnings,
      },
    ],
    duration_ms: Date.now() - t0,
    mode: "offline_culinary",
  };
}

function normalizeStatus(raw: unknown): ScanStatus {
  const s = String(raw || "")
    .trim()
    .toUpperCase();
  if (s === "RED" || s === "DANGER") return "RED";
  if (s === "GREEN" || s === "SAFE") return "GREEN";
  return "YELLOW";
}

export function sanitizeMenuScanResult(
  rawInput: unknown,
  profiles: UserProfile[],
  durationMs = 0
): MenuScanResponse {
  const obj =
    typeof rawInput === "string"
      ? extractJsonObject(rawInput)
      : rawInput && typeof rawInput === "object"
      ? (rawInput as Record<string, unknown>)
      : {};

  if (obj.is_readable === false) {
    return {
      is_readable: false,
      unreadable_reason:
        String(obj.unreadable_reason || "").trim() ||
        "Ảnh trang thực đơn hiện hơi mờ hoặc lóa đèn nên AI chưa đọc rõ tên món ăn. Bạn hãy chụp gần từng khung món hơn nhé!",
      restaurant_cuisine: "",
      dishes: [],
      duration_ms: durationMs,
      mode: "gemini",
    };
  }

  const rawDishes = Array.isArray(obj.dishes) ? obj.dishes : [];
  if (rawDishes.length === 0) {
    return {
      is_readable: false,
      unreadable_reason:
        "Không tìm thấy danh sách món ăn rõ ràng trên ảnh này. Vui lòng chụp thẳng vào trang thực đơn có chữ tên món.",
      restaurant_cuisine: "",
      dishes: [],
      duration_ms: durationMs,
      mode: "gemini",
    };
  }

  const dishes: MenuDishAnalysis[] = rawDishes
    .slice(0, 15)
    .map((item: unknown, idx: number) => {
      const d =
        item && typeof item === "object"
          ? (item as Record<string, unknown>)
          : {};

      const rawWarnings = Array.isArray(d.profile_warnings)
        ? d.profile_warnings
        : [];

      const profile_warnings: DishProfileWarning[] = profiles.map((p, pIdx) => {
        const found =
          rawWarnings.find(
            (w: unknown) =>
              w &&
              typeof w === "object" &&
              String((w as Record<string, unknown>).profile_id || "") === p.id
          ) || rawWarnings[pIdx];

        if (!found || typeof found !== "object") {
          return {
            profile_id: p.id,
            profile_name: p.name,
            status: "YELLOW",
            reason:
              "Nên hỏi kỹ nhân viên phục vụ về nước xốt và gia vị nêm nếm của món này.",
          };
        }
        const fObj = found as Record<string, unknown>;
        return {
          profile_id: p.id,
          profile_name: p.name,
          status: normalizeStatus(fObj.status),
          reason:
            String(fObj.reason || "").trim() ||
            "Đã kiểm tra theo công thức nấu truyền thống.",
        };
      });

      let overall = normalizeStatus(d.overall_status);
      // Chốt chặn Safety-First: Nếu bất kỳ thành viên nào bị RED -> món ăn phải mang nhãn RED
      if (profile_warnings.some((w) => w.status === "RED")) {
        overall = "RED";
      } else if (
        profile_warnings.some((w) => w.status === "YELLOW") &&
        overall === "GREEN"
      ) {
        overall = "YELLOW";
      }

      const hidden_risks = Array.isArray(d.hidden_risks)
        ? d.hidden_risks
            .map((x) => String(x ?? "").trim())
            .filter(Boolean)
            .slice(0, 8)
        : [];

      return {
        id: `ai_dish_${idx}_${Date.now()}`,
        original_name:
          String(d.original_name || "").trim() || `Món số ${idx + 1}`,
        vietnamese_name:
          String(d.vietnamese_name || "").trim() || "Món ăn trên thực đơn",
        description_vi: String(d.description_vi || "").trim(),
        cuisine:
          String(d.cuisine || obj.restaurant_cuisine || "Ẩm thực nhà hàng").trim(),
        overall_status: overall,
        hidden_risks,
        order_tip:
          String(d.order_tip || "").trim() ||
          "Có thể đưa Thẻ Báo Dị Ứng cho nhân viên phục vụ xác nhận lại nguyên liệu bếp dùng.",
        profile_warnings,
      };
    });

  return {
    is_readable: true,
    restaurant_cuisine:
      String(obj.restaurant_cuisine || "Thực đơn nhà hàng").trim(),
    dishes,
    duration_ms: durationMs,
    mode: "gemini",
  };
}

/**
 * Gửi ảnh chụp trang Thực đơn bất kỳ (Thái / Nhật / Hàn / Trung / Âu / Việt) lên Gemini Flash
 * để dịch sang tiếng Việt và suy luận các nguy cơ ẩn theo công thức nấu truyền thống!
 */
export async function analyzeMenuImageWithGemini({
  apiKey,
  proxyUrl,
  model,
  base64Data,
  profiles,
  signal,
  onStatusUpdate,
}: {
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  base64Data: string;
  profiles: UserProfile[];
  signal?: AbortSignal;
  onStatusUpdate?: (msg: string) => void;
}): Promise<MenuScanResponse> {
  const t0 = Date.now();
  const cleanKey = apiKey.trim();
  const cleanProxy = (proxyUrl || "").trim().replace(/\/+$/, "");

  // 1. Hỗ trợ chế độ Backend Proxy (không cần người dùng nhập API Key cá nhân)
  if (!cleanKey && cleanProxy) {
    onStatusUpdate?.("Đang gửi trang thực đơn tới máy chủ SafeScan AI...");
    const proxyRes = await fetchWithTimeoutAndRetry({
      url: `${cleanProxy}/api/analyze`,
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + 4000,
      maxRetries: DEFAULT_MAX_RETRIES,
      externalSignal: signal,
      onRetry: (attempt, max, reason) => {
        onStatusUpdate?.(
          `${reason} — đang kết nối lại máy chủ (${attempt}/${max})...`
        );
      },
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskType: "menu",
          base64Data,
          mimeType: "image/jpeg",
          profiles,
          model,
        }),
      },
    });

    const proxyData = await proxyRes.json().catch(() => null);
    if (!proxyRes.ok) {
      throw new Error(
        proxyData?.error ||
          `Máy chủ Proxy trả về lỗi HTTP ${proxyRes.status} khi đọc thực đơn.`
      );
    }

    return sanitizeMenuScanResult(proxyData, profiles, Date.now() - t0);
  }

  const preferredModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const candidateModels = [
    preferredModel,
    ...["gemini-flash-latest", "gemini-3-flash-preview", "gemini-2.5-flash", "gemini-2.0-flash"].filter(
      (m) => m !== preferredModel
    ),
  ];

  let lastError = "Không thể phân tích ảnh thực đơn.";

  for (const targetModel of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      targetModel
    )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    const res = await fetchWithTimeoutAndRetry({
      url: endpoint,
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS + 4000,
      maxRetries: DEFAULT_MAX_RETRIES,
      externalSignal: signal,
      onRetry: (attempt, max, reason) => {
        onStatusUpdate?.(
          `${reason} — đang dịch lại thực đơn (${attempt}/${max})...`
        );
      },
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Bạn là SafeScan AI ở chế độ "Quét Thực Đơn Nhà Hàng & Du Lịch Quốc Tế" (Thái Lan, Nhật Bản, Hàn Quốc, Trung Hoa, Âu, Việt Nam...).
Hãy đọc các món ăn trên trang thực đơn trong ảnh (tối đa 12 món tiêu biểu), DỊCH TÊN MÓN SANG TIẾNG VIỆT DỄ HIỂU, và quan trọng nhất: SUY LUẬN CÁC NGUYÊN LIỆU ẨN THEO CÔNG THỨC NẤU ĐẶC TRƯNG đối chiếu với hồ sơ sau:
${JSON.stringify({ profiles }, null, 2)}

Quy tắc ẩm thực bắt buộc lưu ý:
- Thái / Indo: Gado-gado, Satay, Pad Thai, Som Tum chứa đậu phộng giã, tôm khô, mắm cá/mắm ruốc; Tom Yum Nam Khon chứa sữa đặc/đạm sữa bò.
- Nhật Bản: Xốt Teriyaki/Sukiyaki/Unagi nấu bằng rượu Mirin & Sake (cảnh báo mẹ bầu/trẻ nhỏ) + nước tương Shoyu chứa lúa mì Gluten; Sashimi/Sushi cá sống/trứng lòng đào cấm cho mẹ bầu; Tempura có bột mì + trứng + chiên chung dầu với tôm.
- Hàn Quốc: Kim chi muối bằng mắm tép biển (Saeujeot) & cá cơm; Bibimbap có dầu mè & trứng lòng đào; tương Hàn chứa đậu nành & lúa mì Gluten.
- Trung Hoa: Há cảo/Xíu mại nhân thịt thường trộn tôm băm & dầu mè; Đậu phụ Tứ Xuyên (Doubanjiang) làm từ Đậu tằm (Fava beans - cấm thiếu men G6PD); món xào có Dầu hào (nhuyễn thể) & bột ngọt MSG.
- Âu: Súp kem làm đặc bằng bột mì + bơ sữa bò (Gluten & Dairy); sốt Pesto có hạt thông/hạt cây + phô mai; Tiramisu có trứng sống + rượu Rum + Caffeine.

Nếu ảnh quá mờ không đọc được tên món nào, trả is_readable = false.
Trả về JSON đúng cấu trúc:
{
  "is_readable": boolean,
  "unreadable_reason": string,
  "restaurant_cuisine": "Tên nền ẩm thực nhận diện được",
  "dishes": [
    {
      "original_name": "Tên gốc trên menu",
      "vietnamese_name": "Tên dịch tiếng Việt dễ hiểu",
      "description_vi": "Mô tả ngắn 1 câu món này làm từ gì",
      "cuisine": "Nhật / Thái / Hàn / Trung / Âu...",
      "overall_status": "RED" | "YELLOW" | "GREEN",
      "hidden_risks": ["Danh sách nguyên liệu ẩn nguy cơ theo công thức nấu"],
      "order_tip": "Mẹo dặn bếp hoặc gợi ý gọi biến thể an toàn hơn",
      "profile_warnings": [
        { "profile_id": string, "profile_name": string, "status": "RED"|"YELLOW"|"GREEN", "reason": "Giải thích tiếng Việt ngắn gọn" }
      ]
    }
  ]
}`,
                },
                {
                  inlineData: {
                    mimeType: "image/jpeg",
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.15,
            responseMimeType: "application/json",
          },
        }),
      },
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg =
        errJson?.error?.message ||
        `Không thể phân tích ảnh thực đơn (HTTP ${res.status}).`;
      if (res.status === 404) {
        lastError = errMsg;
        continue;
      }
      throw new Error(errMsg);
    }

    const data = await res.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";

    if (!rawText) {
      throw new Error("AI không đọc được chữ trên thực đơn. Hãy thử chụp gần và rõ hơn.");
    }

    return sanitizeMenuScanResult(rawText, profiles, Date.now() - t0);
  }

  throw new Error(lastError);
}

export interface ChefAllergyCardContent {
  lang: TravelLanguageCode;
  languageLabel: string;
  flag: string;
  headlineNative: string;
  itemsNative: string[];
  closingNative: string;
  vietnamesePreview: string;
}

const ALLERGY_TRANSLATIONS: Array<{
  matchKeywords: string[];
  vi: string;
  th: string;
  ja: string;
  ko: string;
  zh: string;
  en: string;
}> = [
  {
    matchKeywords: ["thai", "bầu", "pregnant"],
    vi: "Đang mang thai: Không ăn đồ sống/tái, trứng sống và rượu nấu ăn (Mirin/Sake/Rum)",
    th: "กำลังตั้งครรภ์: ไม่ทานอาหารดิบ ไข่ดิบ และแอลกอฮอล์ปรุงอาหาร",
    ja: "妊娠中です：生もの（刺身・生卵）や料理酒・みりん（アルコール）は避けてください",
    ko: "임산부입니다: 날음식(회, 날계란)과 조리용 술(미림/알코올)을 빼주세요",
    zh: "我是孕妇：请勿包含生食（生鱼片、生鸡蛋）及料酒/米酒（酒精）",
    en: "Pregnant: Strictly NO raw fish/meat, raw/runny eggs, or cooking alcohol (Mirin/Sake/Wine)",
  },
  {
    matchKeywords: ["đậu phộng", "peanut", "lạc"],
    vi: "Dị ứng Đậu phộng / Lạc (kể cả xốt & dầu lạc)",
    th: "แพ้ถั่วลิสงอย่างรุนแรง (ห้ามใส่ถั่วลิสง ซอสถั่ว และน้ำมันถั่ว)",
    ja: "ピーナッツ（落花生）アレルギー（ピーナッツソース・油も不可）",
    ko: "땅콩 알레르기 (땅콩 소스 및 땅콩 기름 포함 절대 불가)",
    zh: "对花生严重过敏（请勿使用花生碎、花生酱及花生油）",
    en: "Severe Peanut Allergy (No peanuts, peanut sauce, or peanut oil)",
  },
  {
    matchKeywords: ["hạt cây", "dị ứng hạt", "tree nut", "hạnh nhân", "óc chó", "hạt điều"],
    vi: "Dị ứng Các loại hạt cây (Hạt điều, Hạnh nhân, Óc chó, Hạt thông...)",
    th: "แพ้ถั่วเปลือกแข็งทุกชนิด (เม็ดมะม่วงหิมพานต์ อัลมอนด์ วอลนัท)",
    ja: "ナッツ類アレルギー（カシューナッツ、アーモンド、くるみ、松の実など不可）",
    ko: "견과류 알레르기 (캐슈넛, 아몬드, 호두, 잣 등 사용 불가)",
    zh: "对坚果过敏（腰果、杏仁、核桃、松子等均不可食用）",
    en: "Tree Nut Allergy (No cashews, almonds, walnuts, pine nuts, etc.)",
  },
  {
    matchKeywords: ["sữa bò", "lactose", "whey", "casein", "milk"],
    vi: "Dị ứng Sữa bò, Bơ sữa, Phô mai, Kem tươi & Sữa đặc",
    th: "แพ้นมวัวและผลิตภัณฑ์จากนม (เนย ชีส ครีม นมข้น)",
    ja: "乳製品アレルギー（牛乳・バター・チーズ・生クリーム・練乳は不可）",
    ko: "우유 및 유제품 알레르기 (우유, 버터, 치즈, 생크림 사용 불가)",
    zh: "对牛奶及乳制品过敏（请勿添加牛奶、黄油、奶酪、鲜奶油、炼乳）",
    en: "Dairy / Cow's Milk Allergy (No milk, butter, cheese, cream, or condensed milk)",
  },
  {
    matchKeywords: ["hải sản", "giáp xác", "tôm", "cua", "shellfish"],
    vi: "Dị ứng Tôm, Cua, Hải sản (kể cả mắm tôm/mắm tép, tôm khô & dầu hào)",
    th: "แพ้อาหารทะเล กุ้ง ปู หอย (รวมถึงกุ้งแห้ง กะปิ และซอสหอยนางรม)",
    ja: "甲殻類・魚介アレルギー（エビ・カニ・干しエビ・オイスターソース・魚醤も不可）",
    ko: "갑각류·해산물 알레르기 (새우, 게, 새우젓, 굴소스, 해물 육수 포함 불가)",
    zh: "对海鲜及甲壳类过敏（虾、蟹、虾米、虾酱、蚝油均不可食用）",
    en: "Shellfish & Seafood Allergy (No shrimp, crab, dried shrimp, shrimp paste, or oyster sauce)",
  },
  {
    matchKeywords: ["gluten", "lúa mì", "bột mì"],
    vi: "Dị ứng Gluten / Bột mì (kể cả nước tương có lúa mì & bột chiên)",
    th: "แพ้กลูเตนและแป้งสาลี (รวมถึงซีอิ๊วที่มีส่วนผสมของข้าวสาลี)",
    ja: "グルテン・小麦アレルギー（小麦粉・天ぷら衣・小麦入り醤油も不可）",
    ko: "글루텐·밀가루 알레르기 (밀가루, 튀김옷, 밀 함유 간장 불가)",
    zh: "对麸质/小麦过敏（请勿包含面粉、勾芡小麦粉及含小麦酱油）",
    en: "Gluten / Wheat Allergy (No wheat flour, batter, roux, or wheat soy sauce)",
  },
  {
    matchKeywords: ["trứng", "egg", "albumin"],
    vi: "Dị ứng Trứng các loại (kể cả sốt Mayonnaise & bột áo trứng)",
    th: "แพ้ไข่ทุกชนิด (รวมถึงมายองเนสและแป้งชุบไข่)",
    ja: "卵アレルギー（鶏卵・マヨネーズ・つなぎの卵も不可）",
    ko: "계란(달걀) 알레르기 (마요네즈 및 반죽용 계란 포함 불가)",
    zh: "对蛋类过敏（鸡蛋、蛋黄酱及裹粉蛋液均不可食用）",
    en: "Egg Allergy (No eggs, mayonnaise, or egg batter)",
  },
  {
    matchKeywords: ["đậu nành", "soy"],
    vi: "Dị ứng Đậu nành (Đậu phụ, nước tương, tương Miso)",
    th: "แพ้ถั่วเหลือง (เต้าหู้ ซีอิ๊ว ซอสถั่วเหลือง)",
    ja: "大豆アレルギー（豆腐・醤油・味噌・大豆油は不可）",
    ko: "대두(콩) 알레르기 (두부, 간장, 된장, 고추장 불가)",
    zh: "对大豆过敏（豆腐、酱油、豆瓣酱均不可食用）",
    en: "Soy Allergy (No tofu, soy sauce, miso, or soybean paste)",
  },
  {
    matchKeywords: ["mè", "vừng", "sesame"],
    vi: "Dị ứng Hạt mè / Vừng & Dầu mè",
    th: "แพ้งาและน้ำมันงา",
    ja: "ごまアレルギー（すりごま・ごま油も不可）",
    ko: "참깨 알레르기 (통깨 및 참기름 절대 빼주세요)",
    zh: "对芝麻过敏（请勿添加芝麻粒、芝麻酱及香油/麻油）",
    en: "Sesame Allergy (No sesame seeds, tahini, or sesame oil)",
  },
  {
    matchKeywords: ["dưới 1 tuổi", "dưới 12 tháng"],
    vi: "Có em bé dưới 1 tuổi: Không mật ong, không muối/bột ngọt, không đồ sống",
    th: "สำหรับเด็กอายุต่ำกว่า 1 ปี: ห้ามใส่น้ำผึ้ง ผงชูรส และเกลือ",
    ja: "1歳未満の乳児が食べます：ハチミツ・化学調味料・強い塩分は入れないでください",
    ko: "12개월 미만 아기용: 꿀(보툴리눔 위험), 조미료(MSG), 소금을 빼주세요",
    zh: "未满1周岁婴儿食用：请绝对不要放蜂蜜、味精及过多食盐",
    en: "For infant under 1 year old: Strictly NO honey, NO MSG, and NO added salt",
  },
  {
    matchKeywords: ["g6pd"],
    vi: "Thiếu men G6PD: Tuyệt đối không dùng Đậu tằm (Fava beans / Tương Tứ Xuyên)",
    th: "ภาวะพร่องเอนไซม์ G6PD: ห้ามใส่ถั่วปากอ้า (Fava beans) เด็ดขาด",
    ja: "G6PD欠損症です：ソラマメ（豆板醤など）は絶対に使用しないでください",
    ko: "G6PD 결핍증: 잠두콩(누에콩, 두반장 등)은 절대 넣지 마세요",
    zh: "蚕豆病（G6PD缺乏症）：绝对不可食用蚕豆及郫县豆瓣酱！",
    en: "G6PD Deficiency: Strictly NO Fava / Broad beans (including Doubanjiang paste)",
  },
  {
    matchKeywords: ["bột ngọt", "mì chính", "msg", "621"],
    vi: "Không nêm Bột ngọt / Mì chính (MSG)",
    th: "กรุณาไม่ใส่ผงชูรส (No MSG)",
    ja: "うま味調味料（MSG・味の素）は入れないでください",
    ko: "인공 조미료(MSG)를 넣지 말아 주세요",
    zh: "请不要放味精 / 鸡精（No MSG）",
    en: "Please do NOT add MSG (Monosodium Glutamate)",
  },
];

const HEADER_CLOSING_BY_LANG: Record<
  TravelLanguageCode,
  { label: string; flag: string; headline: string; closing: string }
> = {
  th: {
    label: "Tiếng Thái",
    flag: "🇹🇭",
    headline: "สวัสดีครับ/ค่ะ ครอบครัวของฉันมีข้อจำกัดด้านอาหารและแพ้อาหารดังนี้:",
    closing:
      "กรุณาช่วยแนะนำเมนูที่ปลอดภัย หรือไม่ใส่ส่วนผสมเหล่านี้ให้ด้วยนะครับ/คะ ขอบคุณมากครับ/ค่ะ 🙏",
  },
  ja: {
    label: "Tiếng Nhật",
    flag: "🇯🇵",
    headline: "すみません、食物アレルギーと食事制限があります。以下の食材は食べられません：",
    closing:
      "これらが含まれない安全な料理を教えていただくか、抜いて調理していただけますか？ありがとうございます。🙇",
  },
  ko: {
    label: "Tiếng Hàn",
    flag: "🇰🇷",
    headline: "안녕하세요, 저희 일행에게 식품 알레르기 및 식이 제한이 있습니다:",
    closing:
      "위 재료가 들어가지 않는 안전한 메뉴를 추천해 주시거나 빼고 조리해 주시면 감사하겠습니다! 🙏",
  },
  zh: {
    label: "Tiếng Trung",
    flag: "🇨🇳",
    headline: "您好！我们有严重的食物过敏和饮食禁忌，不能食用以下成分：",
    closing: "烦请帮我们推荐不含以上成分的安全菜品，或在烹饪时完全去除。非常感谢！🙏",
  },
  en: {
    label: "Tiếng Anh",
    flag: "🇬🇧",
    headline: "Hello! We have strict food allergies & dietary restrictions:",
    closing:
      "Could you please let us know which dishes are safe, or prepare our food without these ingredients? Thank you!",
  },
};

/**
 * Sinh "Thẻ Đưa Cho Đầu Bếp / Nhân Viên Phục Vụ" bằng đúng ngôn ngữ bản địa
 * dựa trên hồ sơ thực tế của các thành viên đi ăn cùng nhau!
 */
export function buildChefAllergyCard(
  profiles: UserProfile[],
  lang: TravelLanguageCode
): ChefAllergyCardContent {
  const joinedText = profiles
    .flatMap((p) => [...p.conditions, ...p.allergies])
    .join(" | ")
    .toLowerCase();

  const itemsNative: string[] = [];
  const itemsVi: string[] = [];

  for (const entry of ALLERGY_TRANSLATIONS) {
    if (entry.matchKeywords.some((kw) => joinedText.includes(kw))) {
      itemsNative.push(entry[lang]);
      itemsVi.push(entry.vi);
    }
  }

  if (itemsNative.length === 0) {
    const fallbackNative: Record<TravelLanguageCode, string> = {
      th: "กรุณาแนะนำเมนูที่ปรุงสุกใหม่ สะอาด และไม่เผ็ดจัด",
      ja: "よく火を通した新鮮で安全な料理をおすすめしてください",
      ko: "신선하고 완전히 익힌 안전한 메뉴를 추천해 주세요",
      zh: "请推荐新鲜且完全煮熟的安全菜品",
      en: "Please recommend fresh, thoroughly cooked dishes.",
    };
    itemsNative.push(fallbackNative[lang]);
    itemsVi.push("Vui lòng gợi ý món ăn tươi và nấu chín kỹ.");
  }

  const meta = HEADER_CLOSING_BY_LANG[lang];

  return {
    lang,
    languageLabel: meta.label,
    flag: meta.flag,
    headlineNative: meta.headline,
    itemsNative,
    closingNative: meta.closing,
    vietnamesePreview: itemsVi.join(" • "),
  };
}
