import QRCode from "qrcode";
import { UserProfile } from "../types/safescan";

export interface BilingualItem {
  vi: string;
  en: string;
}

export interface BilingualSafetyPassport {
  profileName: string;
  avatar: string;
  emergencyContact: string;
  allergiesBilingual: BilingualItem[];
  conditionsBilingual: BilingualItem[];
  qrOfflineText: string;
  shareableLink: string;
  shareableMessage: string;
}

const BILINGUAL_DICTIONARY: Array<{
  keywords: string[];
  vi: string;
  en: string;
}> = [
  {
    keywords: ["sữa bò", "whey", "casein", "milk"],
    vi: "Đạm sữa bò (Sữa tươi, Sữa bột, Bơ, Phô mai, Whey, Casein)",
    en: "Cow's Milk Protein (Milk, Butter, Cheese, Cream, Whey, Casein)",
  },
  {
    keywords: ["lactose"],
    vi: "Bất dung nạp đường sữa Lactose",
    en: "Lactose Intolerance (Avoid dairy milk & cream)",
  },
  {
    keywords: ["đậu phộng", "peanut", "lạc"],
    vi: "Đậu phộng / Lạc (kể cả bơ đậu phộng & dầu phộng)",
    en: "Peanuts (including peanut butter, sauce & peanut oil)",
  },
  {
    keywords: ["hạt cây", "dị ứng hạt", "tree nut", "hạnh nhân", "óc chó", "hạt điều"],
    vi: "Các loại hạt cây (Hạt điều, Hạnh nhân, Óc chó, Mắc ca...)",
    en: "Tree Nuts (Cashews, Almonds, Walnuts, Macadamia, Hazelnuts)",
  },
  {
    keywords: ["hải sản", "giáp xác", "tôm", "cua", "shellfish"],
    vi: "Tôm, Cua & Hải sản có vỏ (kể cả mắm tôm/tép & dầu hào)",
    en: "Shellfish & Seafood (Shrimp, Crab, Lobster, Oyster sauce, Shrimp paste)",
  },
  {
    keywords: ["gluten", "lúa mì", "bột mì"],
    vi: "Gluten / Lúa mì (Bột mì, bánh mì, mì sợi, nước tương có lúa mì)",
    en: "Gluten & Wheat (Wheat flour, bread, pasta, regular soy sauce)",
  },
  {
    keywords: ["trứng", "egg", "albumin"],
    vi: "Trứng gia cầm (Lòng trắng, lòng đỏ, sốt Mayonnaise)",
    en: "Eggs (Egg white, yolk, mayonnaise, egg batter)",
  },
  {
    keywords: ["đậu nành", "soy"],
    vi: "Đậu nành (Đậu phụ, sữa đậu nành, nước tương)",
    en: "Soy / Soybeans (Tofu, soy milk, soy sauce)",
  },
  {
    keywords: ["mè", "vừng", "sesame"],
    vi: "Hạt mè / Vừng & Dầu mè",
    en: "Sesame Seeds & Sesame Oil",
  },
  {
    keywords: ["bột ngọt", "mì chính", "msg", "621"],
    vi: "Bột ngọt / Mì chính (MSG / INS 621)",
    en: "MSG (Monosodium Glutamate / E621)",
  },
  {
    keywords: ["dưới 1 tuổi", "dưới 12 tháng"],
    vi: "Trẻ dưới 12 tháng: TUYỆT ĐỐI KHÔNG dùng Mật ong, Muối mặn & Đồ sống",
    en: "Infant <12 months: STRICTLY NO Honey (Botulism risk), NO salt, NO raw food",
  },
  {
    keywords: ["g6pd"],
    vi: "Thiếu men G6PD: CẤM Đậu tằm (Fava beans), Long não (Camphor), Menthol cao",
    en: "G6PD Deficiency: STRICTLY NO Fava/Broad beans, Camphor, or high Menthol",
  },
  {
    keywords: ["hen suyễn", "asthma", "sulfite"],
    vi: "Cơ địa Hen suyễn: Tránh chất bảo quản Sulfite (INS 220–228)",
    en: "Asthma: Avoid Sulfite preservatives (E220–E228 / Metabisulfite)",
  },
  {
    keywords: ["thai", "bầu", "pregnant"],
    vi: "Đang mang thai: Tránh đồ sống/tái, rượu nấu ăn (Mirin) & Retinoids",
    en: "Pregnant: Avoid raw fish/meat/eggs, cooking alcohol & Retinoids",
  },
  {
    keywords: ["tiểu đường", "kiêng đường"],
    vi: "Kiểm soát đường huyết: Hạn chế đường tinh luyện & siro ngọt",
    en: "Low-Sugar / Diabetic Diet: Avoid refined sugar & corn syrup",
  },
  {
    keywords: ["cao huyết áp", "ăn nhạt", "kiêng muối"],
    vi: "Chế độ ăn nhạt / Cao huyết áp: Giảm muối Natri & nước mắm mặn",
    en: "Low-Sodium / Hypertension: Minimize salt, fish sauce & sodium",
  },
  {
    keywords: ["gout", "gút", "acid uric"],
    vi: "Bệnh Gout: Hạn chế hải sản, nội tạng, bia rượu & siro Fructose",
    en: "Gout (High Uric Acid): Limit seafood, organ meats, alcohol & HFCS",
  },
  {
    keywords: ["cồn khô", "alcohol denat"],
    vi: "Mỹ phẩm: Dị ứng Cồn khô (Alcohol Denat.)",
    en: "Skincare: Drying Alcohol Allergy (Alcohol Denat.)",
  },
  {
    keywords: ["hương liệu", "fragrance", "parfum"],
    vi: "Mỹ phẩm: Dị ứng Hương liệu nhân tạo (Fragrance / Parfum)",
    en: "Skincare: Artificial Fragrance / Parfum Allergy",
  },
];

function translateEntry(raw: string): BilingualItem {
  const lower = raw.toLowerCase();
  const matched = BILINGUAL_DICTIONARY.find((d) =>
    d.keywords.some((kw) => lower.includes(kw))
  );
  if (matched) {
    return { vi: matched.vi, en: matched.en };
  }
  return {
    vi: raw,
    en: `Avoid / Caution: ${raw}`,
  };
}

function encodeUtf8Bytes(str: string): Uint8Array {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const low = str.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
        i++;
      }
    }
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

function toBase64UrlUtf8(str: string): string {
  const bytes = encodeUtf8Bytes(str);
  let binary = "";
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;

    binary += chars[b1 >> 2];
    binary += chars[((b1 & 3) << 4) | (b2 >> 4)];
    if (i + 1 < bytes.length) {
      binary += chars[((b2 & 15) << 2) | (b3 >> 6)];
    }
    if (i + 2 < bytes.length) {
      binary += chars[b3 & 63];
    }
  }
  return binary;
}

/**
 * Tạo dữ liệu Hộ Chiếu Dị Ứng Song Ngữ Việt – Anh + Chuỗi QR & Link chia sẻ.
 */
export function buildSafetyPassport(
  profile: UserProfile,
  webBaseUrl = "https://safescan-ai.vercel.app"
): BilingualSafetyPassport {
  const seenVi = new Set<string>();
  const allergiesBilingual: BilingualItem[] = [];
  for (const al of profile.allergies) {
    const tr = translateEntry(al);
    if (!seenVi.has(tr.vi)) {
      seenVi.add(tr.vi);
      allergiesBilingual.push(tr);
    }
  }

  const conditionsBilingual: BilingualItem[] = [];
  for (const cond of profile.conditions) {
    const tr = translateEntry(cond);
    if (!seenVi.has(tr.vi)) {
      seenVi.add(tr.vi);
      conditionsBilingual.push(tr);
    }
  }

  const contact = (profile.emergency_contact || "").trim();
  const cleanBase = webBaseUrl.trim().replace(/\/+$/, "");

  const compactPayload = JSON.stringify({
    n: profile.name,
    av: profile.avatar || "🧑",
    ph: contact,
    al: allergiesBilingual,
    cd: conditionsBilingual,
  });

  const shareableLink = `${cleanBase}/passport?d=${toBase64UrlUtf8(
    compactPayload
  )}`;

  // Chuỗi QR đọc trực tiếp bằng mọi Camera điện thoại kể cả khi người quét không có mạng!
  const avoidShortEn = allergiesBilingual
    .map((x) => x.en.split("(")[0].trim())
    .join("; ");
  const avoidShortVi = allergiesBilingual
    .map((x) => x.vi.split("(")[0].trim())
    .join("; ");
  const condShortVi = conditionsBilingual
    .map((x) => x.vi.split(":")[0].trim())
    .join("; ");

  const qrOfflineText = [
    `[HỘ CHIẾU DỊ ỨNG / ALLERGY PASSPORT]`,
    `Tên/Name: ${profile.name}`,
    avoidShortVi ? `TRÁNH TUYỆT ĐỐI: ${avoidShortVi}` : "",
    avoidShortEn ? `AVOID STRICTLY: ${avoidShortEn}` : "",
    condShortVi ? `Lưu ý/Notes: ${condShortVi}` : "",
    contact ? `SOS / Liên hệ khẩn cấp: ${contact}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const shareableMessage = [
    `🪪 HỘ CHIẾU DỊ ỨNG & AN TOÀN Y TẾ (ALLERGY SAFETY PASSPORT)`,
    `👤 Họ tên / Name: ${profile.avatar || "🧑"} ${profile.name}`,
    contact ? `📞 Liên hệ khẩn cấp / Emergency Contact: ${contact}` : "",
    ``,
    `⛔ DỊ ỨNG CẦN TRÁNH TUYỆT ĐỐI / STRICTLY AVOID:`,
    ...(allergiesBilingual.length > 0
      ? allergiesBilingual.map((x) => `• [VN] ${x.vi}\n  [EN] ${x.en}`)
      : [`• Chưa ghi nhận dị ứng đặc hiệu / None listed`]),
    ...(conditionsBilingual.length > 0
      ? [
          ``,
          `⚕️ TÌNH TRẠNG SỨC KHỎE / MEDICAL NOTES:`,
          ...conditionsBilingual.map((x) => `• [VN] ${x.vi}\n  [EN] ${x.en}`),
        ]
      : []),
    ``,
    `🔗 Link mở thẻ trực tuyến: ${shareableLink}`,
  ]
    .filter((line) => line !== undefined)
    .join("\n");

  return {
    profileName: profile.name,
    avatar: profile.avatar || "🧑",
    emergencyContact: contact,
    allergiesBilingual,
    conditionsBilingual,
    qrOfflineText,
    shareableLink,
    shareableMessage,
  };
}

/**
 * Tạo ma trận điểm ảnh QR Code chuẩn ISO/IEC 18004 chạy 100% Offline bằng pure-JS.
 */
export function generateQrMatrix(content: string): boolean[][] {
  const qr = QRCode.create(content || "SAFESCAN AI", {
    errorCorrectionLevel: "M",
  });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const rows: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(data[r * size + c]));
    }
    rows.push(row);
  }
  return rows;
}
