import { ScanAnalysisResponse, UserProfile } from "@/types/safescan";

export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

const FALLBACK_MODELS = [
  "gemini-flash-latest",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

export function buildSystemInstruction(): string {
  return `Bạn là SafeScan AI — chuyên gia phân tích bảng thành phần thực phẩm, sữa, dược phẩm không kê đơn và mỹ phẩm (chuẩn INCI & tiếng Việt).
Nhiệm vụ của bạn:
1. Kiểm tra chất lượng ảnh: Nếu ảnh quá mờ, bị che khuất, quá nghiêng hoặc hoàn toàn không thấy chữ/thành phần hay tên sản phẩm có thể nhận diện, hãy trả về "is_readable": false kèm "unreadable_reason" hướng dẫn người dùng chụp lại gần và rõ nét vùng Bảng thành phần.
2. Nếu đọc được nhãn:
   - Bóc tách tên sản phẩm ("product_name"), nhóm sản phẩm ("product_category") và danh sách các thành phần chính đọc được ("detected_ingredients").
   - Nếu trên ảnh có Bảng dinh dưỡng (Nutrition Facts / Thành phần dinh dưỡng), đọc định lượng trên 100g hoặc 100ml vào "nutrition_facts" (energy_kcal, sugars_g, sodium_mg, saturated_fat_g, protein_g, is_liquid; nếu ghi Muối/Salt bằng gam thì nhân 393 ra sodium_mg).
   - Phân biệt chính xác thuật ngữ INCI: ví dụ "Alcohol Denat." / "SD Alcohol" / "Ethanol" là cồn khô dễ kích ứng, còn "Cetearyl Alcohol" / "Cetyl Alcohol" / "Stearyl Alcohol" là cồn béo dưỡng ẩm AN TOÀN (không đánh dấu vi phạm dị ứng cồn khô).
   - Lưu ý dẫn xuất ẩn:
     * Đạm sữa bò / Lactose: Whey, Casein, Sodium Caseinate, Milk Powder, Skim Milk, Lactalbumin, Lactose, Butterfat.
     * Thai kỳ cần tránh/thận trọng: Retinol, Retinal, Retinyl Palmitate, Tretinoin, Adapalene, Tazarotene, Hydroquinone (ĐỎ); Salicylic Acid/BHA nồng độ >= 2%, tinh dầu đậm đặc, Caffeine cao (ĐỎ hoặc VÀNG tuỳ nồng độ).
     * Xung đột hoạt chất Skincare: Nếu hồ sơ đang dùng Tretinoin/Retinol hoặc BHA/AHA mạnh mà sản phẩm mới lại chứa Retinol, AHA, BHA, Vitamin C L-AA nồng độ cao hoặc cồn khô mạnh -> cảnh báo ĐỎ hoặc VÀNG (khuyên dùng cách ngày/khác buổi để tránh bỏng rát, vỡ hàng rào bảo vệ da).
3. Đánh giá độc lập cho TỪNG hồ sơ trong danh sách người dùng gửi lên ("profile_results"):
   - "RED": Chứa chất gây dị ứng trực tiếp, chất cấm cho thai kỳ/bệnh lý trong hồ sơ, hoặc xung đột hoạt chất mức nguy hiểm.
   - "YELLOW": Có chất dễ kích ứng nhẹ, hương liệu trên nền da nhạy cảm, cảnh báo "có thể chứa vết dị ứng", hoặc hoạt chất cần dùng giãn cách (cách buổi/cách ngày).
   - "GREEN": An toàn, không phát hiện xung đột với hồ sơ đó.
4. Ngôn ngữ trả về: Tiếng Việt đời thường, ngắn gọn, dễ hiểu cho người tiêu dùng đang đứng tại siêu thị (không dùng thuật ngữ y khoa hàn lâm khó hiểu).`;
}

export function buildUserPrompt(profiles: UserProfile[]): string {
  return `Phân tích ảnh bao bì/nhãn thành phần sản phẩm này đối chiếu với danh sách hồ sơ người dùng dưới đây:
${JSON.stringify({ profiles }, null, 2)}

Hãy trả về kết quả đúng cấu trúc JSON yêu cầu. Đảm bảo mảng "profile_results" có đủ kết quả cho từng hồ sơ theo đúng thứ tự "id" đã cung cấp.`;
}

export const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_readable: {
      type: "BOOLEAN",
      description: "True nếu ảnh đọc được chữ trên bao bì/bảng thành phần, False nếu ảnh quá mờ/nghiêng/không có nhãn.",
    },
    unreadable_reason: {
      type: "STRING",
      description: "Lý do ngắn gọn bằng tiếng Việt nếu is_readable = false.",
    },
    product_name: {
      type: "STRING",
      description: "Tên sản phẩm đọc được trên nhãn (hoặc mô tả ngắn nếu chỉ chụp mặt sau bảng thành phần).",
    },
    product_category: {
      type: "STRING",
      description: "Nhóm sản phẩm: Mỹ phẩm, Thực phẩm, Đồ uống, Sữa, Thực phẩm bổ sung...",
    },
    detected_ingredients: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "Danh sách tối đa 18 thành phần tiêu biểu bóc tách từ ảnh.",
    },
    nutrition_facts: {
      type: "OBJECT",
      properties: {
        basis_label: { type: "STRING" },
        energy_kcal: { type: "NUMBER" },
        sugars_g: { type: "NUMBER" },
        sodium_mg: { type: "NUMBER" },
        saturated_fat_g: { type: "NUMBER" },
        protein_g: { type: "NUMBER" },
        is_liquid: { type: "BOOLEAN" },
      },
    },
    profile_results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          profile_id: { type: "STRING" },
          profile_name: { type: "STRING" },
          status: {
            type: "STRING",
            enum: ["RED", "YELLOW", "GREEN"],
          },
          main_reason: {
            type: "STRING",
            description: "Kết luận chính ngắn gọn trong 1-2 câu tiếng Việt đời thường.",
          },
          advice: {
            type: "STRING",
            description: "Lời khuyên sử dụng/mua sắm thiết thực trong 1 câu.",
          },
          matched_substances: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                severity: {
                  type: "STRING",
                  enum: ["RED", "YELLOW"],
                },
                reason: {
                  type: "STRING",
                  description: "Giải thích vì sao chất này xung đột với hồ sơ bằng tiếng Việt dễ hiểu.",
                },
              },
              required: ["name", "severity", "reason"],
            },
          },
        },
        required: [
          "profile_id",
          "profile_name",
          "status",
          "main_reason",
          "advice",
          "matched_substances",
        ],
      },
    },
  },
  required: [
    "is_readable",
    "product_name",
    "product_category",
    "detected_ingredients",
    "profile_results",
  ],
};

export async function callGeminiVision({
  apiKey,
  model,
  base64Data,
  extraBase64Images = [],
  mimeType,
  profiles,
}: {
  apiKey: string;
  model?: string;
  base64Data: string;
  extraBase64Images?: string[];
  mimeType: string;
  profiles: UserProfile[];
}): Promise<ScanAnalysisResponse> {
  const allFrames = [base64Data, ...extraBase64Images.filter(Boolean)].slice(
    0,
    4
  );
  const stitchPromptPrefix =
    allFrames.length > 1
      ? `[CHẾ ĐỘ GHÉP NHÃN CONG / MULTI-SHOT STITCH: Người dùng gửi ${allFrames.length} ảnh chụp nối tiếp xoay quanh thân chai tròn/bao bì cong. Hãy tự động ghép nối các phần chữ bị khuất ở rìa và khử trùng lặp các từ chụp chồng lấp ở vùng giao nhau để đọc trọn vẹn 100% bảng thành phần trước khi đối chiếu.]\n\n`
      : "";
  const preferredModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const candidateModels = [
    preferredModel,
    ...FALLBACK_MODELS.filter((m) => m !== preferredModel),
  ];

  let lastError = "Không thể kết nối tới Gemini API.";

  for (const candidateModel of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      candidateModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
      systemInstruction: {
        parts: [{ text: buildSystemInstruction() }],
      },
      contents: [
        {
          role: "user",
          parts: [
            { text: `${stitchPromptPrefix}${buildUserPrompt(profiles)}` },
            ...allFrames.map((frameData) => ({
              inlineData: {
                mimeType,
                data: frameData,
              },
            })),
          ],
        },
      ],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: "application/json",
        responseSchema: GEMINI_RESPONSE_SCHEMA,
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg =
        errJson?.error?.message || `Lỗi HTTP ${res.status} từ Gemini API.`;

      // Nếu model bị deprecated / 404 thì tự động thử model kế tiếp trong danh sách
      if (res.status === 404) {
        lastError = `Model "${candidateModel}" không khả dụng (${errMsg}).`;
        continue;
      }
      if (res.status === 400 && errMsg.toLowerCase().includes("api key")) {
        throw new Error(
          "API Key không hợp lệ. Vui lòng kiểm tra lại mã khóa từ Google AI Studio."
        );
      }
      if (res.status === 429) {
        throw new Error(
          "Tạm thời vượt giới hạn lượt gọi miễn phí (Rate Limit 429). Vui lòng thử lại sau vài giây."
        );
      }
      throw new Error(errMsg);
    }

    const data = await res.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";

    if (!rawText) {
      throw new Error("AI không trả về dữ liệu văn bản hợp lệ. Hãy thử chụp lại ảnh rõ hơn.");
    }

    const parsed = JSON.parse(rawText) as ScanAnalysisResponse;
    return {
      ...parsed,
      mode: "gemini",
      model_used: candidateModel,
    };
  }

  throw new Error(lastError);
}

export async function callGeminiMenuVision({
  apiKey,
  model,
  base64Data,
  mimeType,
  profiles,
}: {
  apiKey: string;
  model?: string;
  base64Data: string;
  mimeType: string;
  profiles: UserProfile[];
}): Promise<Record<string, unknown>> {
  const preferredModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const candidateModels = [
    preferredModel,
    ...FALLBACK_MODELS.filter((m) => m !== preferredModel),
  ];

  let lastError = "Không thể kết nối tới Gemini API để dịch thực đơn.";

  for (const candidateModel of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      candidateModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Bạn là SafeScan AI ở chế độ "Quét Thực Đơn Nhà Hàng & Du Lịch Quốc Tế" (Thái Lan, Nhật Bản, Hàn Quốc, Trung Hoa, Âu, Việt Nam...).
Hãy đọc các món ăn trên trang thực đơn trong ảnh (tối đa 12 món tiêu biểu), DỊCH TÊN MÓN SANG TIẾNG VIỆT DỄ HIỂU, và SUY LUẬN CÁC NGUYÊN LIỆU ẨN THEO CÔNG THỨC NẤU ĐẶC TRƯNG đối chiếu với hồ sơ sau:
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
                  mimeType,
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
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg =
        errJson?.error?.message || `Lỗi HTTP ${res.status} từ Gemini API.`;
      if (res.status === 404) {
        lastError = `Model "${candidateModel}" không khả dụng (${errMsg}).`;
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

    return JSON.parse(rawText) as Record<string, unknown>;
  }

  throw new Error(lastError);
}

export async function callGeminiPillVision({
  apiKey,
  model,
  base64Data,
  mimeType,
}: {
  apiKey: string;
  model?: string;
  base64Data: string;
  mimeType: string;
}): Promise<Record<string, unknown>> {
  const preferredModel = (model || DEFAULT_GEMINI_MODEL).trim();
  const candidateModels = [
    preferredModel,
    ...FALLBACK_MODELS.filter((m) => m !== preferredModel),
  ];

  let lastError = "Không thể kết nối tới Gemini API để đọc ảnh vỉ thuốc.";

  for (const candidateModel of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      candidateModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Bạn là dược sĩ lâm sàng của SafeScan AI. Hãy đọc ảnh vỉ thuốc, hộp thuốc hoặc đơn thuốc này và trích xuất các thuốc nhận diện được.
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
}`,
              },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg =
        errJson?.error?.message || `Lỗi HTTP ${res.status} từ Gemini API.`;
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
      throw new Error("AI không đọc được chữ trên vỉ thuốc / đơn thuốc.");
    }

    return JSON.parse(rawText) as Record<string, unknown>;
  }

  throw new Error(lastError);
}
