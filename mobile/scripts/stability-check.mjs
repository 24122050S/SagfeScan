import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const mobileRoot = process.cwd();
const outDir = path.join(mobileRoot, ".tmp-stability-test");

fs.rmSync(outDir, { recursive: true, force: true });
const tscBin = path.join(
  mobileRoot,
  "node_modules",
  "typescript",
  "bin",
  "tsc"
);

execFileSync(
  process.execPath,
  [
    tscBin,
    "--ignoreConfig",
    "src/lib/networkResilience.ts",
    "src/lib/responseSanitizer.ts",
    "src/lib/offlineDictionary.ts",
    "src/lib/vnProductCatalog.ts",
    "src/lib/barcodeService.ts",
    "src/lib/geminiService.ts",
    "src/lib/battleService.ts",
    "src/lib/smartSwapService.ts",
    "src/lib/menuTravelService.ts",
    "src/lib/routineResolverService.ts",
    "src/lib/reactionDetectiveService.ts",
    "src/lib/passportService.ts",
    "src/lib/hybridBarcodeCache.ts",
    "src/lib/paoAndReminderService.ts",
    "src/lib/nutritionAndSpeechService.ts",
    "src/lib/drugInteractionService.ts",
    "src/lib/storage.ts",
    "--outDir",
    outDir,
    "--module",
    "CommonJS",
    "--target",
    "ES2022",
    "--moduleResolution",
    "bundler",
    "--esModuleInterop",
    "--skipLibCheck",
  ],
  { stdio: "inherit" }
);
fs.writeFileSync(
  path.join(outDir, "package.json"),
  JSON.stringify({ type: "commonjs" })
);

// Tạo mock AsyncStorage gọn nhẹ trong thư mục test tạm để kiểm thử trọn vẹn L1 Storage trong Node
const mockAsyncDir = path.join(
  outDir,
  "node_modules",
  "@react-native-async-storage",
  "async-storage"
);
fs.mkdirSync(mockAsyncDir, { recursive: true });
fs.writeFileSync(
  path.join(mockAsyncDir, "package.json"),
  JSON.stringify({ name: "@react-native-async-storage/async-storage", main: "index.js" })
);
fs.writeFileSync(
  path.join(mockAsyncDir, "index.js"),
  `const mem = new Map();
const api = {
  getItem: async (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: async (k, v) => { mem.set(k, String(v)); },
  removeItem: async (k) => { mem.delete(k); },
  __clearAll: () => mem.clear(),
};
module.exports = { __esModule: true, default: api, ...api };`
);

try {
  const {
    fetchWithTimeoutAndRetry,
    isScanCancelledError,
    ScanTimeoutError,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "networkResilience.js")).href
  );

  const { extractJsonObject, sanitizeScanAnalysis } = await import(
    pathToFileURL(path.join(outDir, "lib", "responseSanitizer.js")).href
  );

  const { analyzeIngredientsOffline, extractBeneficialIngredients } =
    await import(
      pathToFileURL(path.join(outDir, "lib", "offlineDictionary.js")).href
    );

  const { searchCatalogByKeyword } = await import(
    pathToFileURL(path.join(outDir, "lib", "vnProductCatalog.js")).href
  );

  const { lookupProductByBarcode, analyzeIngredientsTextSmart } = await import(
    pathToFileURL(path.join(outDir, "lib", "barcodeService.js")).href
  );

  const { analyzeLabelWithGemini } = await import(
    pathToFileURL(path.join(outDir, "lib", "geminiService.js")).href
  );

  const { PRESET_BATTLE_PAIRS, runSideBySideBattle } = await import(
    pathToFileURL(path.join(outDir, "lib", "battleService.js")).href
  );

  const { getSmartSwapRecommendations } = await import(
    pathToFileURL(path.join(outDir, "lib", "smartSwapService.js")).href
  );

  const {
    analyzeMenuByDishQueryOrSample,
    analyzeMenuImageWithGemini,
    buildChefAllergyCard,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "menuTravelService.js")).href
  );

  const {
    SAMPLE_SKINCARE_SHELF_TEMPLATE,
    SAMPLE_SUPPLEMENT_SHELF_TEMPLATE,
    resolveSkincareRoutine,
    resolveSupplementSchedule,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "routineResolverService.js")).href
  );

  const { investigateHiddenCulprits } = await import(
    pathToFileURL(path.join(outDir, "lib", "reactionDetectiveService.js")).href
  );

  const { buildSafetyPassport, generateQrMatrix } = await import(
    pathToFileURL(path.join(outDir, "lib", "passportService.js")).href
  );

  const {
    lookupAndEvaluateHybridBarcode,
    resetHybridCacheMemoryForTests,
    saveToHybridBarcodeCache,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "hybridBarcodeCache.js")).href
  );
  const {
    addHistoryItem,
    loadDailyCompletedMap,
    loadHistory,
    loadMedications,
    loadReactionLogs,
    loadSettings,
    loadShelfItems,
    saveDailyCompletedMap,
    saveMedications,
    saveSettings,
    saveShelfItems,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "storage.js")).href
  );
  const {
    auditMedicationCabinet,
    enrichScanWithActiveMedications,
    extractMedicationsFromPhotoWithGemini,
    VN_COMMON_MEDICATIONS,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "drugInteractionService.js")).href
  );
  const {
    buildNutritionGauges,
    composeVietnameseVoiceScript,
    enrichAnalysisWithNutritionFacts,
    extractNutritionFactsFromText,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "nutritionAndSpeechService.js")).href
  );
  const {
    buildShelfNotificationBlueprints,
    buildTodayActionChecklist,
    evaluateItemPao,
    inferDefaultPaoMonths,
  } = await import(
    pathToFileURL(path.join(outDir, "lib", "paoAndReminderService.js")).href
  );
  const mockAsyncMod = await import(
    pathToFileURL(path.join(mockAsyncDir, "index.js")).href
  );

  const TEST_PROFILES = [
    {
      id: "p1",
      name: "Mẹ bầu",
      conditions: ["Đang mang thai tuần 16"],
      active_ingredients: ["Tretinoin 0.05%"],
      allergies: ["Cồn khô (Alcohol Denat)", "Keo ong"],
    },
    {
      id: "p2",
      name: "Bé Bi",
      conditions: ["Dị ứng đạm sữa bò", "Bất dung nạp Lactose"],
      active_ingredients: [],
      allergies: ["Whey Protein", "Đậu phộng (Peanuts)"],
    },
  ];

  console.log("🔍 [1/14] Kiểm tra bóc tách JSON bị bọc markdown / nhiễu văn bản...");
  const noisyRaw = `Kết quả:\n\`\`\`json\n{
    "is_readable": true,
    "product_name": "  Serum BHA  ",
    "detected_ingredients": ["Water", "", null, "water", "Retinol 0.5%"],
    "profile_results": [
      {
        "profile_id": "p1",
        "profile_name": "Mẹ bầu",
        "status": "green",
        "main_reason": "",
        "matched_substances": [
          { "name": "Retinol 0.5%", "severity": "RED", "reason": "Chống chỉ định thai kỳ" }
        ]
      }
    ]
  }\n\`\`\``;
  assert.equal(extractJsonObject(noisyRaw).is_readable, true);

  console.log("🛡️ [2/14] Kiểm tra chốt chặn Safety-First Status Override & Missing Profile...");
  const clean = sanitizeScanAnalysis(noisyRaw, TEST_PROFILES);
  assert.equal(clean.profile_results[0].status, "RED");
  assert.equal(clean.profile_results[1].status, "YELLOW");

  console.log("🔄 [3/14] Kiểm tra Auto-Retry tự phục hồi khi mạng lỗi 503 tạm thời...");
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) return new Response("Unavailable", { status: 503 });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  try {
    const res = await fetchWithTimeoutAndRetry({
      url: "https://example.com/mock-gemini",
      init: { method: "POST" },
      timeoutMs: 2000,
      maxRetries: 2,
    });
    assert.equal(res.status, 200);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("⏱️ [4/14] Kiểm tra ngắt đúng hạn (Timeout) khi mạng treo...");
  globalThis.fetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("Aborted", "AbortError"));
      });
    });
  try {
    await assert.rejects(
      () =>
        fetchWithTimeoutAndRetry({
          url: "https://example.com/hang",
          init: { method: "POST" },
          timeoutMs: 70,
          maxRetries: 1,
        }),
      (err) => err instanceof ScanTimeoutError
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("🛑 [5/14] Kiểm tra nút 'Hủy quét' (AbortController) ngắt tức thì...");
  const userController = new AbortController();
  globalThis.fetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("Aborted", "AbortError"));
      });
    });
  try {
    setTimeout(() => userController.abort(), 30);
    await assert.rejects(
      () =>
        fetchWithTimeoutAndRetry({
          url: "https://example.com/cancel",
          init: { method: "POST" },
          timeoutMs: 5000,
          maxRetries: 2,
          externalSignal: userController.signal,
        }),
      (err) => isScanCancelledError(err)
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("🌿 [6/14] Kiểm tra chống báo nhầm: Cồn béo, Bơ hạt mỡ, Sữa rửa mặt, Nước cốt dừa...");
  const safeVeganResult = analyzeIngredientsOffline({
    productName: "Sữa rửa mặt B5 dưỡng ẩm",
    rawIngredientsText:
      "Sữa rửa mặt dịu nhẹ: Water, Glycerin, Panthenol, Cetearyl Alcohol, Cetyl Alcohol, Stearyl Alcohol, Butyrospermum Parkii (Shea Butter), Nước cốt dừa (Coconut Milk), Lactic Acid.",
    profiles: TEST_PROFILES,
  });
  assert.equal(
    safeVeganResult.profile_results[0].matched_substances.some((m) =>
      m.name.includes("Cồn khô")
    ),
    false
  );
  assert.equal(safeVeganResult.profile_results[1].status, "GREEN");

  console.log("🚨 [7/14] Kiểm tra phát hiện Offline: Retinol, Alpha-Arbutin, Cồn khô, Whey & Đậu phộng...");
  const hazardResult = analyzeIngredientsOffline({
    productName: "Sản phẩm hỗn hợp test xung đột",
    rawIngredientsText:
      "Water, Alcohol Denat., Retinol 0.5%, Alpha-Arbutin, Whey Protein, Sodium Caseinate, Arachis Hypogaea (Peanut) Oil",
    profiles: TEST_PROFILES,
  });
  assert.equal(hazardResult.profile_results[0].status, "RED");
  assert.equal(hazardResult.profile_results[1].status, "RED");

  console.log("🎯 [8/14] Kiểm tra bắt tự động từ khóa Dị ứng tự nhập riêng ('Keo ong')...");
  const customAllergyResult = analyzeIngredientsOffline({
    productName: "Xịt họng thảo dược",
    rawIngredientsText:
      "Nước tinh khiết, Mật ong, Chiết xuất keo ong tự nhiên, Bạc hà",
    profiles: TEST_PROFILES,
  });
  assert.equal(customAllergyResult.profile_results[0].status, "RED");

  console.log("📊 [9/14] Kiểm tra luồng tra cứu Mã Vạch OpenFoodFacts...");
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        status: 1,
        product: {
          brands: "Ferrero",
          product_name: "Bơ Hạt Phỉ Ca Cao",
          categories: "Thực phẩm phết bánh",
          ingredients_text_vi:
            "Đường, dầu cọ, hạt phỉ 13%, sữa bột tách kem 8.7%, ca cao giảm béo",
          allergens_tags: ["en:milk", "en:nuts"],
        },
      }),
      { status: 200 }
    );
  try {
    const bcInfo = await lookupProductByBarcode("3017620422003");
    assert.equal(bcInfo.found, true);
    assert.equal(bcInfo.source, "open_facts");
    const bcAnalysis = await analyzeIngredientsTextSmart({
      ingredientsText: bcInfo.ingredientsText,
      productName: bcInfo.productName,
      productCategory: bcInfo.category,
      allergenTags: bcInfo.allergenTags,
      profiles: TEST_PROFILES,
      preferOffline: true,
      barcode: bcInfo.barcode,
    });
    assert.equal(bcAnalysis.profile_results[1].status, "RED");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("👶 [10/14] Kiểm tra cảnh báo ĐỎ Mật ong & Muối/MSG (INS 621) cho Trẻ dưới 1 tuổi...");
  const infantProfile = [
    {
      id: "infant1",
      name: "Bé 8 tháng",
      conditions: ["Trẻ dưới 1 tuổi (Kỵ mật ong/muối)"],
      active_ingredients: [],
      allergies: [],
    },
  ];
  const infantCheck = analyzeIngredientsOffline({
    productName: "Bánh gạo mật ong ăn dặm",
    rawIngredientsText: "Bột gạo, Mật ong (Honey 2%), Muối ăn, Chất điều vị INS 621",
    profiles: infantProfile,
  });
  assert.equal(infantCheck.profile_results[0].status, "RED");
  assert.ok(infantCheck.profile_results[0].matched_substances.length >= 2);

  console.log("🧬 [11/14] Kiểm tra chống chỉ định Thiếu men G6PD (Đậu tằm, Camphor, Menthol, INS 250)...");
  const g6pdProfile = [
    {
      id: "g6pd1",
      name: "Bé thiếu G6PD",
      conditions: ["Thiếu men G6PD"],
      active_ingredients: [],
      allergies: [],
    },
  ];
  const g6pdCheck = analyzeIngredientsOffline({
    productName: "Snack đậu tằm & xúc xích",
    rawIngredientsText: "Đậu tằm (Fava Bean), Thịt heo, chất bảo quản INS 250, Menthol",
    profiles: g6pdProfile,
  });
  assert.equal(g6pdCheck.profile_results[0].status, "RED");

  console.log("🫁 [12/14] Kiểm tra cảnh báo Hen suyễn với phụ gia Sulfite (INS 220 / INS 223)...");
  const asthmaProfile = [
    {
      id: "asthma1",
      name: "Người hen suyễn",
      conditions: ["Hen suyễn (Nhạy cảm Sulfite)"],
      active_ingredients: [],
      allergies: [],
    },
  ];
  const asthmaCheck = analyzeIngredientsOffline({
    productName: "Mơ sấy dẻo",
    rawIngredientsText: "Mơ tươi, Đường, Chất bảo quản INS 223 (Sodium Metabisulfite)",
    profiles: asthmaProfile,
  });
  assert.equal(asthmaCheck.profile_results[0].status, "RED");

  console.log("🇻🇳 [13/14] Kiểm tra Kho Sản Phẩm Việt Nam Offline (Mã vạch 893... không cần mạng + Điểm cộng B5/Rau má)...");
  // Chặn hoàn toàn mạng để chứng minh mã vạch Việt Nam chạy 100% Offline
  globalThis.fetch = async () => {
    throw new Error("Offline!");
  };
  try {
    const vnItem = await lookupProductByBarcode("8934563138165"); // Mì Hảo Hảo
    assert.equal(vnItem.found, true);
    assert.equal(vnItem.source, "local_catalog");
    assert.ok(vnItem.productName.includes("Hảo Hảo"));
  } finally {
    globalThis.fetch = originalFetch;
  }

  const cicaplast = searchCatalogByKeyword("La Roche-Posay")[0];
  assert.ok(cicaplast);
  const goodHighlights = extractBeneficialIngredients(cicaplast.ingredientsText);
  assert.ok(goodHighlights.some((h) => h.includes("Panthenol")));
  assert.ok(goodHighlights.some((h) => h.includes("Rau má")));

  console.log("🔐 [14/14] Kiểm tra định tuyến qua Backend Proxy khi không nhập API Key cá nhân...");
  let proxyCalledUrl = "";
  globalThis.fetch = async (url) => {
    proxyCalledUrl = String(url);
    return new Response(
      JSON.stringify({
        is_readable: true,
        product_name: "Kem dưỡng B5 qua Proxy",
        product_category: "Mỹ phẩm",
        detected_ingredients: ["Water", "Panthenol", "Ceramide NP"],
        profile_results: [
          {
            profile_id: "p1",
            profile_name: "Mẹ bầu",
            status: "GREEN",
            main_reason: "An toàn",
            advice: "Dùng tốt",
            matched_substances: [],
          },
        ],
        model_used: "gemini-flash-latest",
      }),
      { status: 200 }
    );
  };
  try {
    const proxyRes = await analyzeLabelWithGemini({
      apiKey: "",
      proxyUrl: "https://safescan-demo.vercel.app/",
      base64Data: "FAKE_BASE64_IMAGE_DATA_FOR_PROXY_TEST",
      profiles: [TEST_PROFILES[0]],
    });
    assert.equal(proxyCalledUrl, "https://safescan-demo.vercel.app/api/analyze");
    assert.equal(proxyRes.profile_results[0].status, "GREEN");
    assert.ok((proxyRes.beneficial_ingredients || []).length >= 2);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("⚖️ [15/17] Kiểm tra Đặt Lên Bàn Cân: Đấu 2 Kem Chống Nắng cho Mẹ bầu (Chọn Món B an toàn)...");
  const kcnPair = PRESET_BATTLE_PAIRS[0];
  const kcnBattle = await runSideBySideBattle({
    slotA: kcnPair.slotA,
    slotB: kcnPair.slotB,
    profiles: [TEST_PROFILES[0]],
    apiKey: "",
  });
  assert.equal(kcnBattle.winner, "B");
  assert.equal(kcnBattle.sideA.overallStatus, "RED");
  assert.equal(kcnBattle.sideB.overallStatus, "GREEN");
  assert.ok(kcnBattle.sideB.safetyScore >= 90);
  assert.ok(kcnBattle.sideA.safetyScore <= 38);

  console.log("🚨 [16/17] Kiểm tra chốt chặn Bàn Cân khi CẢ 2 MÓN ĐỀU ĐỎ ('BOTH_UNSAFE')...");
  const bothBadBattle = await runSideBySideBattle({
    slotA: {
      id: "bad-a",
      sourceType: "text",
      labelHint: "Kem A chứa Retinol",
      ingredientsText: "Aqua, Retinol 1.0%, Alcohol Denat.",
    },
    slotB: {
      id: "bad-b",
      sourceType: "text",
      labelHint: "Kem B chứa Hydroquinone",
      ingredientsText: "Aqua, Hydroquinone 4%, Methylparaben",
    },
    profiles: [TEST_PROFILES[0]],
    apiKey: "",
  });
  assert.equal(bothBadBattle.winner, "BOTH_UNSAFE");

  console.log("📸 [17/17] Kiểm tra Bàn Cân Multimodal gửi song song 2 ảnh bao bì trong 1 lượt gọi Gemini...");
  let multimodalPartsCount = 0;
  globalThis.fetch = async (_url, init) => {
    const reqBody = JSON.parse(String(init?.body || "{}"));
    multimodalPartsCount = reqBody?.contents?.[0]?.parts?.length || 0;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    product_a: {
                      is_readable: true,
                      product_name: "Sữa Hạt A (Có Sữa Bột)",
                      product_category: "Sữa",
                      detected_ingredients: ["Nước", "Whey Protein"],
                      profile_results: [
                        {
                          profile_id: "p2",
                          profile_name: "Bé Bi",
                          status: "RED",
                          main_reason: "Chứa đạm sữa bò Whey",
                          advice: "Tránh dùng",
                          matched_substances: [
                            {
                              name: "Whey Protein",
                              severity: "RED",
                              reason: "Gây dị ứng đạm sữa bò",
                            },
                          ],
                        },
                      ],
                    },
                    product_b: {
                      is_readable: true,
                      product_name: "Sữa Yến Mạch Thuần Chay B",
                      product_category: "Sữa hạt",
                      detected_ingredients: ["Nước", "Yến mạch", "Inulin"],
                      profile_results: [
                        {
                          profile_id: "p2",
                          profile_name: "Bé Bi",
                          status: "GREEN",
                          main_reason: "100% thực vật an toàn",
                          advice: "Dùng tốt",
                          matched_substances: [],
                        },
                      ],
                    },
                    verdict_summary:
                      "Sữa Yến Mạch B an toàn tuyệt đối cho Bé Bi vì hoàn toàn không chứa đạm sữa bò như hộp A.",
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200 }
    );
  };
  try {
    const imgBattle = await runSideBySideBattle({
      slotA: {
        id: "cam-a",
        sourceType: "camera",
        base64Data: "IMG_A_BASE64",
      },
      slotB: {
        id: "cam-b",
        sourceType: "camera",
        base64Data: "IMG_B_BASE64",
      },
      profiles: [TEST_PROFILES[1]],
      apiKey: "FAKE_TEST_KEY",
    });
    // 1 text prompt + 2 inlineData images = 3 parts trong 1 request duy nhất!
    assert.equal(multimodalPartsCount, 3);
    assert.equal(imgBattle.winner, "B");
    assert.ok(imgBattle.verdictReason.includes("Sữa Yến Mạch B"));
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("🔄 [18/20] Kiểm tra Smart Swap cho Serum Đèn Đỏ (Mẹ bầu) -> Gợi ý đúng Serum XANH tại Hasaki/Guardian...");
  const redSerumScan = analyzeIngredientsOffline({
    productName: "Serum Trị Mụn Retinol 0.5% + BHA",
    productCategory: "Serum đặc trị",
    rawIngredientsText: "Aqua, Alcohol Denat., Retinol 0.5%, Salicylic Acid 2%",
    profiles: [TEST_PROFILES[0]],
  });
  const serumSwaps = getSmartSwapRecommendations({
    currentAnalysis: redSerumScan,
    profiles: [TEST_PROFILES[0]],
    shopeeAffiliateId: "partner_9988",
    lazadaAffiliateId: "laz_7766",
  });
  assert.ok(serumSwaps.length >= 2);
  assert.ok(serumSwaps.some((s) => s.name.includes("Azelaic Acid")));
  assert.ok(
    serumSwaps.every(
      (s) => s.retailers.includes("Hasaki") || s.retailers.includes("Guardian")
    )
  );

  console.log("🛡️ [19/20] Kiểm tra Smart Swap tự động loại trừ dị ứng chéo (Bé vừa dị ứng Sữa bò vừa dị ứng Hạt cây)...");
  const multiAllergyKid = [
    {
      id: "kid_multi",
      name: "Bé Đa Dị Ứng",
      conditions: ["Dị ứng đạm sữa bò"],
      active_ingredients: [],
      allergies: ["Whey Protein", "Dị ứng hạt cây (Tree Nuts)"],
    },
  ];
  const redCowMilkScan = analyzeIngredientsOffline({
    productName: "Sữa Tươi Tiệt Trùng Có Đường",
    productCategory: "Sữa",
    rawIngredientsText: "Sữa bò tươi 96%, Đường kính",
    profiles: multiAllergyKid,
  });
  const milkSwaps = getSmartSwapRecommendations({
    currentAnalysis: redCowMilkScan,
    profiles: multiAllergyKid,
  });
  assert.ok(milkSwaps.length >= 2);
  // Có gợi ý Sữa Yến Mạch Oatside / Sữa Gạo Lứt
  assert.ok(milkSwaps.some((s) => s.name.includes("Oatside")));
  // BẮT BUỘC tự động loại bỏ Sữa Hạnh Nhân 137 Degrees vì bé bị dị ứng Hạt cây!
  assert.equal(
    milkSwaps.some((s) => s.name.toLowerCase().includes("hạnh nhân")),
    false
  );

  console.log("💰 [20/20] Kiểm tra đường dẫn Tiếp thị Liên kết (Shopee Mall & Lazada Mall Affiliate URLs)...");
  const firstSwap = serumSwaps[0];
  assert.ok(firstSwap.shopeeMallUrl.includes("shopee.vn/search?"));
  assert.ok(firstSwap.shopeeMallUrl.includes("mall=1"));
  assert.ok(firstSwap.shopeeMallUrl.includes("an_partner_9988"));
  assert.ok(firstSwap.lazadaMallUrl.includes("lazada.vn/catalog/?"));
  assert.ok(firstSwap.lazadaMallUrl.includes("service=lazmall"));
  assert.ok(firstSwap.lazadaMallUrl.includes("mm_laz_7766"));

  console.log("🥜 [21/24] Kiểm tra Thực Đơn Du Lịch: Sốt Gado-gado phát hiện đậu phộng nghiền ẩn...");
  const gadoCheck = analyzeMenuByDishQueryOrSample({
    queryText: "Gado-gado",
    profiles: TEST_PROFILES,
  });
  assert.equal(gadoCheck.dishes.length, 1);
  // Bé Bi dị ứng đậu phộng -> Gado-gado phải báo ĐỎ!
  assert.equal(gadoCheck.dishes[0].overall_status, "RED");

  console.log("🇯🇵 [22/24] Kiểm tra Thực Đơn Nhật Bản (Tokyo): Cảnh báo rượu Mirin Teriyaki & Sashimi cho Mẹ bầu, giữ Cá hồi nướng muối XANH...");
  const japanMenu = analyzeMenuByDishQueryOrSample({
    sampleMenuId: "menu-japan-tokyo",
    profiles: [TEST_PROFILES[0]], // Mẹ bầu
  });
  const teriyakiDish = japanMenu.dishes.find((d) =>
    d.id.includes("teriyaki")
  );
  const sashimiDish = japanMenu.dishes.find((d) => d.id.includes("sashimi"));
  const shioSalmonDish = japanMenu.dishes.find((d) =>
    d.id.includes("shio-salmon")
  );
  assert.equal(teriyakiDish.overall_status, "RED");
  assert.equal(sashimiDish.overall_status, "RED");
  assert.equal(shioSalmonDish.overall_status, "GREEN");

  console.log("🍲 [23/24] Kiểm tra Súp Kem Âu (Bột mì Gluten + Sữa bò ẩn) & Mapo Tofu Trung Hoa (Đậu tằm G6PD)...");
  const glutenProfile = [
    {
      id: "gl1",
      name: "Người kiêng Gluten & G6PD",
      conditions: ["Thiếu men G6PD"],
      active_ingredients: [],
      allergies: ["Gluten / Lúa mì"],
    },
  ];
  const soupCheck = analyzeMenuByDishQueryOrSample({
    queryText: "Cream soup",
    profiles: glutenProfile,
  });
  assert.equal(soupCheck.dishes[0].overall_status, "RED");

  const mapoCheck = analyzeMenuByDishQueryOrSample({
    queryText: "Mapo Tofu",
    profiles: glutenProfile,
  });
  assert.equal(mapoCheck.dishes[0].overall_status, "RED");

  console.log("🗣️ [24/24] Kiểm tra Thẻ Đưa Cho Đầu Bếp 5 ngôn ngữ (Thái, Nhật, Hàn, Trung, Anh)...");
  for (const lang of ["th", "ja", "ko", "zh", "en"]) {
    const card = buildChefAllergyCard(TEST_PROFILES, lang);
    assert.ok(card.itemsNative.length >= 3);
    assert.ok(card.headlineNative.length > 10);
  }

  console.log("🧴 [25/30] Kiểm tra Tủ Đồ Skincare: Tự đẩy Vitamin C sang Sáng & tách Chẵn/Lẻ cho Retinol vs BHA...");
  const sampleSkincareShelf = SAMPLE_SKINCARE_SHELF_TEMPLATE.map((t, i) => ({
    ...t,
    id: `sk_${i}`,
    profileId: "p1",
    addedAt: new Date().toISOString(),
  }));
  const skPlan = resolveSkincareRoutine(sampleSkincareShelf);
  assert.ok(skPlan.morningSteps.some((s) => s.name.includes("Vitamin C")));
  assert.equal(
    skPlan.evenNightSteps.some((s) => s.name.includes("Vitamin C")),
    false
  );
  assert.ok(skPlan.evenNightSteps.some((s) => s.name.includes("Retinol")));
  assert.equal(
    skPlan.evenNightSteps.some((s) => s.name.includes("BHA")),
    false
  );
  assert.ok(skPlan.oddNightSteps.some((s) => s.name.includes("BHA")));
  assert.ok(skPlan.resolvedConflicts.length >= 2);

  console.log("💊 [26/30] Kiểm tra Tủ Đồ Thực Phẩm Bổ Sung: Chia khung giờ tách Sắt vs Canxi và Kẽm vs Đồng...");
  const sampleSuppShelf = SAMPLE_SUPPLEMENT_SHELF_TEMPLATE.map((t, i) => ({
    ...t,
    id: `sp_${i}`,
    profileId: "p1",
    addedAt: new Date().toISOString(),
  }));
  const suppPlan = resolveSupplementSchedule(sampleSuppShelf);
  const earlySlot = suppPlan.slots.find((s) => s.slotKey === "early_morning");
  const breakfastSlot = suppPlan.slots.find(
    (s) => s.slotKey === "after_breakfast"
  );
  const lunchSlot = suppPlan.slots.find((s) => s.slotKey === "after_lunch");
  const eveningSlot = suppPlan.slots.find((s) => s.slotKey === "evening");
  assert.ok(earlySlot.items.some((i) => i.name.includes("Sắt")));
  assert.ok(lunchSlot.items.some((i) => i.name.includes("Canxi")));
  assert.ok(breakfastSlot.items.some((i) => i.name.includes("Kẽm")));
  assert.ok(eveningSlot.items.some((i) => i.name.includes("Đồng")));
  assert.ok(suppPlan.absorptionWarnings.length >= 2);

  console.log("🕵️ [27/30] Kiểm tra Reaction Detective (48h): Loại trừ Nước/Glycerin, bắt trúng Hương liệu & Polysorbate...");
  const skinReactionLog = {
    id: "log_skin_1",
    profileId: "p2",
    timestamp: new Date().toISOString(),
    symptoms: ["Lên mụn ẩn / Mụn li ti hàng loạt"],
    consumedProducts: [
      {
        name: "Toner A",
        ingredientsList: ["Water", "Glycerin", "Polysorbate 20", "Parfum"],
      },
      {
        name: "Mask B",
        ingredientsList: ["Aqua", "Glycerin", "Polysorbate 80", "Fragrance"],
      },
      {
        name: "Primer C",
        ingredientsList: ["Water", "Isopropyl Myristate", "Parfum"],
      },
    ],
  };
  const skinSuspects = investigateHiddenCulprits({
    targetLog: skinReactionLog,
    allProfileLogs: [skinReactionLog],
    profile: TEST_PROFILES[1],
  });
  assert.equal(
    skinSuspects.some((s) => s.ingredientName.toLowerCase().includes("water")),
    false
  );
  assert.equal(
    skinSuspects.some((s) =>
      s.ingredientName.toLowerCase().includes("glycerin")
    ),
    false
  );
  assert.ok(
    skinSuspects[0].ingredientName.includes("Hương liệu") &&
    skinSuspects[0].matchedProductsCount === 3
  );
  assert.ok(
    skinSuspects.some(
      (s) =>
        s.ingredientName.includes("Polysorbate") &&
        s.matchedProductsCount === 3
    )
  );

  console.log("🥛 [28/30] Kiểm tra Reaction Detective Thực phẩm: Khoanh vùng Bột ngọt INS 621 lặp lại sau ăn...");
  const foodLog = {
    id: "log_food_1",
    profileId: "p1",
    timestamp: new Date().toISOString(),
    symptoms: ["Đầy bụng / Đau quặn / Tiêu chảy"],
    consumedProducts: [
      { name: "Snack 1", ingredientsList: ["Gạo trắng", "INS 621", "Đường"] },
      {
        name: "Súp ăn liền 2",
        ingredientsList: ["Nước", "Monosodium Glutamate", "Hành lá"],
      },
    ],
  };
  const foodSuspects = investigateHiddenCulprits({
    targetLog: foodLog,
    allProfileLogs: [foodLog],
    profile: TEST_PROFILES[0],
  });
  assert.ok(foodSuspects.some((s) => s.ingredientName.includes("Bột ngọt")));

  console.log("🪪 [29/30] Kiểm tra Hộ Chiếu Dị Ứng Song Ngữ Việt – Anh & Link chia sẻ...");
  const passport = buildSafetyPassport(
    {
      ...TEST_PROFILES[1],
      emergency_contact: "Mẹ Lan 0909123456",
    },
    "https://safescan-ai.vercel.app"
  );
  assert.ok(
    passport.allergiesBilingual.some((a) =>
      a.en.includes("Cow's Milk Protein")
    )
  );
  assert.ok(passport.allergiesBilingual.some((a) => a.en.includes("Peanuts")));
  assert.ok(passport.shareableLink.startsWith("https://safescan-ai.vercel.app/passport?d="));
  assert.ok(passport.qrOfflineText.includes("0909123456"));

  console.log("📱 [30/30] Kiểm tra sinh ma trận Mã QR Offline chuẩn ISO...");
  const matrix = generateQrMatrix(passport.qrOfflineText);
  assert.ok(matrix.length >= 25);
  assert.equal(matrix.length, matrix[0].length);
  // Góc trên trái Finder Pattern của mọi mã QR chuẩn luôn là ô đen (true)
  assert.equal(matrix[0][0], true);

  console.log("🌟 [31/35] Kiểm tra Hybrid Barcode Cache: Người đầu tiên chụp sản phẩm mới -> Lưu chuẩn hóa v1...");
  let syncedServerRecord = null;
  globalThis.fetch = async (_url, init) => {
    if (init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      syncedServerRecord = { ...body, revision: 1, scan_hits: 1 };
      return new Response(
        JSON.stringify({ saved: true, record: syncedServerRecord }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ found: false }), { status: 200 });
  };
  try {
    const firstContribution = await saveToHybridBarcodeCache({
      barcode: "8939998887771",
      proxyUrl: "https://safescan-community.vercel.app",
      analysis: {
        is_readable: true,
        product_name: "Sữa Tươi Nội Địa Mới",
        product_category: "Sữa",
        detected_ingredients: ["Sữa bò tươi 96%", "Đường kính", "Vitamin D3"],
        profile_results: [],
      },
    });
    assert.equal(firstContribution.revision, 1);
    assert.ok(syncedServerRecord !== null);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("⚡ [32/35] Kiểm tra Hybrid Barcode Cache L1: Người thứ 2 quét mã -> <0.3s, Chi phí AI = $0 (0 network calls)...");
  globalThis.fetch = async () => {
    throw new Error("Không được phép gọi mạng hay gọi AI khi đã có Cache L1!");
  };
  try {
    const secondUserHit = await lookupAndEvaluateHybridBarcode({
      rawBarcode: "8939998887771",
      profiles: TEST_PROFILES, // Bé Bi dị ứng đạm sữa bò
    });
    assert.ok(secondUserHit !== null);
    assert.equal(secondUserHit.mode, "community_cache");
    assert.equal(secondUserHit.cache_revision, 1);
    assert.equal(secondUserHit.profile_results[1].status, "RED");
    assert.ok(secondUserHit.duration_ms < 250);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("☁️ [33/35] Kiểm tra Hybrid Barcode Cache L2: Điện thoại mới tinh tải JSON từ Server Cộng đồng ($0 AI)...");
  mockAsyncMod.default.__clearAll();
  resetHybridCacheMemoryForTests();
  globalThis.fetch = async (url) => {
    assert.ok(String(url).includes("/api/barcode-cache?barcode=8939998887771"));
    return new Response(
      JSON.stringify({ found: true, record: syncedServerRecord }),
      { status: 200 }
    );
  };
  try {
    const thirdDeviceHit = await lookupAndEvaluateHybridBarcode({
      rawBarcode: "8939998887771",
      proxyUrl: "https://safescan-community.vercel.app",
      profiles: [TEST_PROFILES[1]],
    });
    assert.ok(thirdDeviceHit !== null);
    assert.equal(thirdDeviceHit.mode, "community_cache");
    assert.equal(thirdDeviceHit.profile_results[0].status, "RED");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("🔄 [34/35] Kiểm tra nút 'Bao bì đổi mẫu mới - Chụp lại': Nâng công thức lên v2 (Đổi sang Yến mạch XANH)...");
  const updatedRec = await saveToHybridBarcodeCache({
    barcode: "8939998887771",
    analysis: {
      is_readable: true,
      product_name: "Sữa Yến Mạch Mẫu Mới (Đã Bỏ Sữa Bò)",
      product_category: "Sữa hạt",
      detected_ingredients: ["Nước suối", "Sữa yến mạch 12%", "Canxi"],
      profile_results: [],
    },
  });
  assert.equal(updatedRec.revision, 2);
  const afterReformulationHit = await lookupAndEvaluateHybridBarcode({
    rawBarcode: "8939998887771",
    profiles: [TEST_PROFILES[1]],
  });
  assert.equal(afterReformulationHit.cache_revision, 2);
  assert.equal(afterReformulationHit.profile_results[0].status, "GREEN");

  console.log("🧩 [35/35] Kiểm tra Multi-Shot Stitch: Chụp 3 góc xoay quanh thân chai tròn -> Gộp 1 lượt gọi AI duy nhất...");
  let stitchPartsSent = 0;
  let stitchPromptIncluded = false;
  globalThis.fetch = async (_url, init) => {
    const parsedBody = JSON.parse(String(init?.body || "{}"));
    const parts = parsedBody?.contents?.[0]?.parts || [];
    stitchPartsSent = parts.length;
    stitchPromptIncluded = String(parts[0]?.text || "").includes(
      "CHẾ ĐỘ GHÉP NHÃN CONG"
    );
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    is_readable: true,
                    product_name: "Dầu Gội Thân Tròn Đã Ghép 3 Góc",
                    product_category: "Chăm sóc tóc",
                    detected_ingredients: [
                      "Aqua",
                      "Panthenol",
                      "Sodium Lauryl Sulfate",
                      "Parfum",
                    ],
                    profile_results: [
                      {
                        profile_id: "p1",
                        profile_name: "Mẹ bầu",
                        status: "GREEN",
                        main_reason: "Đọc đủ 100% nhãn cong, an toàn",
                        advice: "Dùng bình thường",
                        matched_substances: [],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200 }
    );
  };
  try {
    const stitchedRes = await analyzeLabelWithGemini({
      apiKey: "FAKE_STITCH_KEY",
      base64Data: "FRAME_1_LEFT_EDGE",
      extraBase64Images: ["FRAME_2_CENTER", "FRAME_3_RIGHT_EDGE"],
      profiles: [TEST_PROFILES[0]],
    });
    // 1 prompt + 3 inlineData frames = 4 parts trong đúng 1 request!
    assert.equal(stitchPartsSent, 4);
    assert.equal(stitchPromptIncluded, true);
    assert.equal(stitchedRes.stitched_frames_count, 3);
    assert.equal(stitchedRes.detected_ingredients.length, 4);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("💾 [36/39] Kiểm tra hồi quy AsyncStorage History: Bảo toàn community_cache, barcode, cache_revision, stitched_frames_count & beneficial_ingredients...");
  await addHistoryItem({
    id: "scan_regression_1",
    timestamp: new Date().toISOString(),
    target_label: "Cả nhà (3 người)",
    is_family_mode: true,
    overall_status: "GREEN",
    analysis: {
      is_readable: true,
      product_name: "Sữa Yến Mạch Đã Lưu Cache",
      product_category: "Sữa hạt",
      detected_ingredients: ["Nước", "Yến mạch", "Panthenol", "Ceramide NP"],
      beneficial_ingredients: ["Panthenol (Vitamin B5)", "Ceramide NP"],
      profile_results: [],
      mode: "community_cache",
      barcode: "8939998887771",
      cache_revision: 2,
      stitched_frames_count: 3,
    },
  });
  const reloadedHistory = await loadHistory();
  const savedHist = reloadedHistory.find((h) => h.id === "scan_regression_1");
  assert.ok(savedHist);
  assert.equal(savedHist.analysis.mode, "community_cache");
  assert.equal(savedHist.analysis.barcode, "8939998887771");
  assert.equal(savedHist.analysis.cache_revision, 2);
  assert.equal(savedHist.analysis.stitched_frames_count, 3);
  assert.deepEqual(savedHist.analysis.beneficial_ingredients, [
    "Panthenol (Vitamin B5)",
    "Ceramide NP",
  ]);

  console.log("🧹 [37/39] Kiểm tra hồi quy lọc dữ liệu hỏng trong Tủ Đồ & Nhật Ký Kích Ứng...");
  await mockAsyncMod.default.setItem(
    "@safescan_shelf_v1",
    JSON.stringify([null, { name: "" }, { name: "Serum B5", category: "skincare", ingredientsList: ["Water", "Panthenol"] }])
  );
  await mockAsyncMod.default.setItem(
    "@safescan_reactions_v1",
    JSON.stringify([{ bad: true }, { id: "r1", symptoms: ["Ngứa"], consumedProducts: [{ name: "Món A", ingredientsList: ["Parfum"] }] }])
  );
  const cleanShelf = await loadShelfItems();
  const cleanReactions = await loadReactionLogs();
  assert.equal(cleanShelf.length, 1);
  assert.equal(cleanShelf[0].name, "Serum B5");
  assert.equal(cleanReactions.length, 1);
  assert.equal(cleanReactions[0].consumedProducts[0].name, "Món A");

  console.log("🌐 [38/39] Kiểm tra hồi quy Quét Ảnh Thực Đơn qua Backend Proxy khi không có API Key cá nhân...");
  let menuProxyTaskType = "";
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), "https://safescan-proxy.vercel.app/api/analyze");
    const body = JSON.parse(String(init?.body || "{}"));
    menuProxyTaskType = body.taskType;
    return new Response(
      JSON.stringify({
        is_readable: true,
        restaurant_cuisine: "Nhật Bản",
        dishes: [
          {
            original_name: "鶏の照り焼き",
            vietnamese_name: "Gà nướng xốt Teriyaki",
            description_vi: "Gà phết rượu Mirin & Shoyu",
            cuisine: "Nhật Bản",
            overall_status: "RED",
            hidden_risks: ["Rượu Mirin", "Lúa mì Gluten"],
            order_tip: "Đổi sang nướng muối Shio-yaki",
            profile_warnings: [
              {
                profile_id: "p1",
                profile_name: "Mẹ bầu",
                status: "RED",
                reason: "Chứa rượu nấu ăn Mirin",
              },
            ],
          },
        ],
      }),
      { status: 200 }
    );
  };
  try {
    const proxyMenuRes = await analyzeMenuImageWithGemini({
      apiKey: "",
      proxyUrl: "https://safescan-proxy.vercel.app/",
      base64Data: "FAKE_MENU_IMG",
      profiles: [TEST_PROFILES[0]],
    });
    assert.equal(menuProxyTaskType, "menu");
    assert.equal(proxyMenuRes.is_readable, true);
    assert.equal(proxyMenuRes.dishes[0].overall_status, "RED");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("🔗 [39/39] Kiểm tra hồi quy giải mã Base64URL UTF-8 Tiếng Việt + Emoji khớp 100% trang Web /passport...");
  const dParam = new URL(passport.shareableLink).searchParams.get("d");
  assert.ok(dParam);
  const b64 = dParam.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "===".slice((b64.length + 3) % 4);
  const decodedWebJson = JSON.parse(Buffer.from(padded, "base64").toString("utf-8"));
  assert.equal(decodedWebJson.n, TEST_PROFILES[1].name);
  assert.equal(decodedWebJson.ph, "Mẹ Lan 0909123456");
  assert.ok(Array.isArray(decodedWebJson.al) && decodedWebJson.al.length >= 2);

  console.log("⏳ [40/44] Kiểm tra suy luận Hạn mở nắp PAO thông minh (Sữa bột 1M, Vitamin C 3M, Retinol/BHA 6M, Kem B5 12M)...");
  assert.equal(
    inferDefaultPaoMonths("Sữa Bột Công Thức Cho Bé", "food_daily", "Whey"),
    1
  );
  assert.equal(
    inferDefaultPaoMonths("Serum Vitamin C 15%", "skincare", "L-Ascorbic Acid"),
    3
  );
  assert.equal(
    inferDefaultPaoMonths("Kem Đêm Retinol 0.5%", "skincare", "Retinol"),
    6
  );
  assert.equal(
    inferDefaultPaoMonths("Kem Dưỡng Cicaplast B5+", "skincare", "Panthenol"),
    12
  );

  console.log("🧪 [41/44] Kiểm tra đếm ngược PAO: FRESH -> EXPIRING_SOON (<=14 ngày) -> EXPIRED (Cảnh báo oxy hóa Vitamin C)...");
  const refNow = new Date("2026-11-25T10:00:00.000Z");
  const soonVitC = evaluateItemPao(
    {
      id: "vitc_soon",
      profileId: "p1",
      name: "Serum Vitamin C 15%",
      category: "skincare",
      ingredientsText: "L-Ascorbic Acid",
      ingredientsList: ["L-Ascorbic Acid"],
      addedAt: "2026-09-04T10:00:00.000Z",
      openedAt: "2026-09-04T10:00:00.000Z", // 82 ngày trước (PAO 3M = 90 ngày -> còn 8 ngày!)
      paoMonths: 3,
    },
    refNow
  );
  assert.equal(soonVitC.status, "EXPIRING_SOON");
  assert.equal(soonVitC.daysRemaining, 8);

  const expiredVitC = evaluateItemPao(
    {
      id: "vitc_exp",
      profileId: "p1",
      name: "Serum Vitamin C Cũ",
      category: "skincare",
      ingredientsText: "L-Ascorbic Acid",
      ingredientsList: ["L-Ascorbic Acid"],
      addedAt: "2026-08-01T10:00:00.000Z",
      openedAt: "2026-08-01T10:00:00.000Z", // >115 ngày trước -> quá hạn PAO 3M!
      paoMonths: 3,
    },
    refNow
  );
  assert.equal(expiredVitC.status, "EXPIRED");
  assert.ok(expiredVitC.daysRemaining < 0);
  assert.ok(expiredVitC.spoilageWarning.includes("oxy hóa"));

  console.log("📅 [42/44] Kiểm tra Checklist Hôm Nay tự đổi lịch theo Thứ (Thứ 2 Chẵn Retinol • Thứ 3 Lẻ BHA • Chủ Nhật Nghỉ Phục Hồi)...");
  const mixedShelf = [
    ...sampleSkincareShelf.map((it) => ({
      ...it,
      openedAt: it.name.includes("Vitamin C")
        ? "2026-07-01T00:00:00.000Z" // Cố tình cho lọ Vitamin C quá hạn để test cờ chặn!
        : "2026-11-10T00:00:00.000Z",
    })),
    ...sampleSuppShelf.map((it) => ({
      ...it,
      openedAt: "2026-11-10T00:00:00.000Z",
      paoMonths: 12,
    })),
  ];
  const mondayCheck = buildTodayActionChecklist({
    shelfItems: mixedShelf,
    skincarePlan: skPlan,
    supplementPlan: suppPlan,
    now: new Date("2026-11-23T08:00:00"), // Thứ Hai
  });
  const monNight = mondayCheck.tasks.find(
    (t) => t.taskId === "skincare_night_today"
  );
  assert.ok(monNight.items.some((i) => i.name.includes("Retinol")));
  assert.equal(
    monNight.items.some((i) => i.name.includes("BHA")),
    false
  );
  // Lọ Vitamin C quá hạn phải bị đánh dấu đỏ ngay trong Checklist Sáng!
  const monMorning = mondayCheck.tasks.find(
    (t) => t.taskId === "skincare_morning"
  );
  const vitCInTask = monMorning.items.find((i) => i.name.includes("Vitamin C"));
  assert.equal(vitCInTask.isExpiredPao, true);

  const tuesdayCheck = buildTodayActionChecklist({
    shelfItems: mixedShelf,
    skincarePlan: skPlan,
    supplementPlan: suppPlan,
    now: new Date("2026-11-24T08:00:00"), // Thứ Ba
  });
  const tueNight = tuesdayCheck.tasks.find(
    (t) => t.taskId === "skincare_night_today"
  );
  assert.ok(tueNight.items.some((i) => i.name.includes("BHA")));
  assert.equal(
    tueNight.items.some((i) => i.name.includes("Retinol")),
    false
  );

  const sundayCheck = buildTodayActionChecklist({
    shelfItems: mixedShelf,
    skincarePlan: skPlan,
    supplementPlan: suppPlan,
    now: new Date("2026-11-29T08:00:00"), // Chủ Nhật
  });
  const sunNight = sundayCheck.tasks.find(
    (t) => t.taskId === "skincare_night_today"
  );
  assert.equal(
    sunNight.items.some(
      (i) => i.name.includes("Retinol") || i.name.includes("BHA")
    ),
    false
  );
  assert.ok(sunNight.items.some((i) => i.name.includes("Cicaplast")));

  console.log("🔔 [43/44] Kiểm tra Lập lịch Chuông Nhắc OS: Đủ DAILY/WEEKLY/DATE & tự động loại bỏ lọ quá hạn PAO khỏi lời nhắc...");
  const blueprints = buildShelfNotificationBlueprints({
    profileName: "Mẹ Bầu",
    shelfItems: mixedShelf,
    skincarePlan: skPlan,
    supplementPlan: suppPlan,
    settings: {
      enabled: true,
      morningSkincareHour: 7,
      morningSkincareMinute: 30,
      nightSkincareHour: 21,
      nightSkincareMinute: 30,
      supplementRemindersEnabled: true,
      paoExpiryAlertsEnabled: true,
    },
    now: refNow,
  });
  assert.ok(blueprints.some((b) => b.id === "notif_supp_early_morning"));
  assert.ok(blueprints.some((b) => b.id === "notif_supp_after_lunch"));
  assert.ok(
    blueprints.some(
      (b) => b.id === "notif_skincare_even_wd2" && b.trigger.kind === "weekly"
    )
  );
  assert.ok(
    blueprints.some(
      (b) => b.id === "notif_skincare_odd_wd3" && b.trigger.kind === "weekly"
    )
  );
  assert.ok(blueprints.some((b) => b.id.startsWith("notif_pao_7d_")));
  // Lọ Vitamin C đã quá hạn PAO KHÔNG ĐƯỢC nằm trong nội dung chuông nhắc bôi buổi sáng!
  const morningBp = blueprints.find((b) => b.id === "notif_skincare_morning");
  assert.equal(morningBp.body.includes("Serum Vitamin C"), false);
  assert.ok(morningBp.body.includes("Anessa"));

  console.log("✅ [44/44] Kiểm tra lưu tiến độ Checklist Hôm Nay & tự động Reset khi bước sang ngày mới...");
  await saveShelfItems(mixedShelf);
  const loadedShelfWithPao = await loadShelfItems();
  assert.equal(loadedShelfWithPao[1].paoMonths, 3);
  await saveDailyCompletedMap("2026-11-25", {
    p1: ["supp_early_morning", "skincare_morning"],
  });
  const sameDayMap = await loadDailyCompletedMap("2026-11-25");
  assert.equal(sameDayMap.p1.length, 2);
  const nextDayMap = await loadDailyCompletedMap("2026-11-26");
  assert.deepEqual(nextDayMap, {});

  console.log("📊 [45/50] Kiểm tra bóc tách định lượng Nutrition Facts từ văn bản & quy đổi Muối (Salt g -> Natri mg)...");
  const parsedNut = extractNutritionFactsFromText(
    "Nước ép táo tươi. Thành phần dinh dưỡng trên 100ml: Năng lượng: 58 kcal, Đường tổng số: 13,2g, Muối: 2.0g",
    "Nước Ép Táo",
    "Đồ uống"
  );
  assert.ok(parsedNut);
  assert.equal(parsedNut.is_liquid, true);
  assert.equal(parsedNut.energy_kcal, 58);
  assert.equal(parsedNut.sugars_g, 13.2);
  // 2.0g Muối NaCl * 393 = 786mg Natri!
  assert.equal(parsedNut.sodium_mg, 786);

  console.log("🤰 [46/50] Kiểm tra Mẹ bầu Tiểu đường thai kỳ: Báo ĐỎ Nước ép 'không thêm đường' nhưng đường tự nhiên 12.8g/100ml...");
  const gdmProfile = [
    {
      id: "gdm_mom",
      name: "Mẹ Bầu Tiểu Đường Thai Kỳ",
      conditions: ["Đang bầu (Mang thai)", "Tiểu đường thai kỳ (Kiểm soát đường huyết)"],
      active_ingredients: [],
      allergies: [],
    },
  ];
  const juiceCheck = await analyzeIngredientsTextSmart({
    productName: "Nước Ép Táo Nguyên Chất Không Đường Thêm",
    productCategory: "Nước giải khát",
    ingredientsText:
      "100% Nước táo ép tự nhiên, Vitamin C. Dinh dưỡng trên 100ml: Đường tổng số: 12.8g, Natri: 15mg, Năng lượng: 54 kcal.",
    profiles: gdmProfile,
    preferOffline: true,
  });
  assert.equal(juiceCheck.profile_results[0].status, "RED");
  assert.ok(
    juiceCheck.profile_results[0].main_reason.includes("12.8g/100ml")
  );
  const gauges = buildNutritionGauges(juiceCheck.nutrition_facts);
  assert.equal(gauges.find((g) => g.key === "sugars").level, "RED");

  console.log("👴 [47/50] Kiểm tra Ông Bà Cao huyết áp & Trẻ <1 tuổi: Báo ĐỎ Mì gói 2150mg Natri (>100% giới hạn WHO cả ngày)...");
  const seniorAndBabyProfiles = [
    {
      id: "grandpa_bp",
      name: "Ông Nội",
      conditions: ["Cao huyết áp / Ăn nhạt (Kiêng muối)", "Bệnh Gout (Tăng Acid Uric)"],
      active_ingredients: [],
      allergies: [],
    },
    {
      id: "infant_9m",
      name: "Bé Sóc 9 Tháng",
      conditions: ["Trẻ dưới 1 tuổi (Kỵ mật ong/muối)"],
      active_ingredients: [],
      allergies: [],
    },
  ];
  const haohaoInfo = await lookupProductByBarcode("8934563138165");
  assert.equal(haohaoInfo.found, true);
  assert.equal(haohaoInfo.nutritionFacts.sodium_mg, 2150);
  const noodleRes = await analyzeIngredientsTextSmart({
    productName: haohaoInfo.productName,
    productCategory: haohaoInfo.category,
    ingredientsText: haohaoInfo.ingredientsText,
    nutritionFacts: haohaoInfo.nutritionFacts,
    profiles: seniorAndBabyProfiles,
    preferOffline: true,
  });
  assert.equal(noodleRes.profile_results[0].status, "RED");
  assert.equal(noodleRes.profile_results[1].status, "RED");
  assert.ok(
    noodleRes.profile_results[0].matched_substances.some((m) =>
      m.name.includes("2150mg")
    )
  );

  console.log("🌍 [48/50] Kiểm tra quét Mã Vạch OpenFoodFacts tự đọc nutriments (sodium_100g: 0.85g -> 850mg)...");
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        status: 1,
        product: {
          product_name: "Sốt Gia Vị Nhập Khẩu",
          brands: "TestBrand",
          categories: "Sauces",
          ingredients_text: "Water, Tomato, Spices",
          nutriments: {
            "energy-kcal_100g": 120,
            sugars_100g: 16.5,
            sodium_100g: 0.85,
            "saturated-fat_100g": 1.2,
          },
        },
      }),
      { status: 200 }
    );
  try {
    const offLookup = await lookupProductByBarcode("4901234567890");
    assert.equal(offLookup.found, true);
    assert.equal(offLookup.nutritionFacts.sodium_mg, 850);
    assert.equal(offLookup.nutritionFacts.sugars_g, 16.5);
    const enrichedOff = enrichAnalysisWithNutritionFacts(
      {
        is_readable: true,
        product_name: offLookup.productName,
        product_category: offLookup.category,
        detected_ingredients: ["Water", "Tomato"],
        profile_results: [
          {
            profile_id: "grandpa_bp",
            profile_name: "Ông Nội",
            status: "GREEN",
            main_reason: "Thành phần gia vị cơ bản",
            advice: "Dùng vừa phải",
            matched_substances: [],
          },
        ],
      },
      [seniorAndBabyProfiles[0]],
      offLookup.nutritionFacts
    );
    assert.equal(enrichedOff.profile_results[0].status, "RED");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("🔊 [49/50] Kiểm tra biên soạn Kịch bản Đọc Giọng Nói Tiếng Việt mượt, sạch ký hiệu & rõ đơn vị cho Ông Bà...");
  const spokenText = composeVietnameseVoiceScript(noodleRes, "grandpa_bp");
  assert.ok(spokenText.includes("Ông Nội"));
  assert.ok(spokenText.includes("Cảnh báo Đèn Đỏ"));
  assert.ok(spokenText.includes("mi-li-gam"));
  assert.ok(spokenText.includes("một trăm gam"));
  // Kịch bản đọc cho ảnh mờ
  const blurrySpoken = composeVietnameseVoiceScript({
    is_readable: false,
    product_name: "",
    product_category: "",
    detected_ingredients: [],
    profile_results: [],
  });
  assert.ok(blurrySpoken.includes("hơi mờ"));

  console.log("💾 [50/50] Kiểm tra lưu bền vững Nutrition Facts trong Lịch sử & Cài đặt Tự đọc / Chữ lớn...");
  await saveSettings({
    apiKey: "",
    model: "gemini-flash-latest",
    autoSpeakResult: true,
    seniorLargeText: true,
  });
  const savedSet = await loadSettings();
  assert.equal(savedSet.autoSpeakResult, true);
  assert.equal(savedSet.seniorLargeText, true);

  await addHistoryItem({
    id: "hist_nut_1",
    timestamp: new Date().toISOString(),
    target_label: "Ông Nội",
    is_family_mode: false,
    overall_status: "RED",
    analysis: noodleRes,
  });
  const histAfterNut = await loadHistory();
  const foundNutHist = histAfterNut.find((h) => h.id === "hist_nut_1");
  assert.equal(foundNutHist.analysis.nutrition_facts.sodium_mg, 2150);

  console.log("🚨 [51/56] Kiểm tra Chống Quá Liều Thuốc: Phát hiện trùng Paracetamol giữa Panadol Extra + Tiffy Dey...");
  const coldMeds = [
    {
      id: "m1",
      profileId: "p3",
      brandName: VN_COMMON_MEDICATIONS[0].brandName, // Panadol Extra
      activeSubstancesText: VN_COMMON_MEDICATIONS[0].activeSubstancesText,
      addedAt: new Date().toISOString(),
    },
    {
      id: "m2",
      profileId: "p3",
      brandName: VN_COMMON_MEDICATIONS[1].brandName, // Tiffy Dey
      activeSubstancesText: VN_COMMON_MEDICATIONS[1].activeSubstancesText,
      addedAt: new Date().toISOString(),
    },
    {
      id: "m3",
      profileId: "p3",
      brandName: VN_COMMON_MEDICATIONS[6].brandName, // Ciprofloxacin 500mg
      activeSubstancesText: VN_COMMON_MEDICATIONS[6].activeSubstancesText,
      addedAt: new Date().toISOString(),
    },
  ];
  const adultProfile = {
    id: "p3",
    name: "Ông xã",
    conditions: [],
    active_ingredients: [],
    allergies: [],
  };
  const medAudit = auditMedicationCabinet({
    medications: coldMeds,
    shelfItems: sampleSuppShelf, // Có Viên Canxi & Viên Sắt!
    profile: adultProfile,
  });
  assert.ok(
    medAudit.duplicateAlerts.some(
      (d) =>
        d.canonicalGroup.includes("Paracetamol") &&
        d.severity === "RED" &&
        d.involvedMedications.length === 2
    )
  );

  console.log("🥛 [52/56] Kiểm tra Tương Kỵ Chéo Tủ Thuốc vs Tủ Đồ Vitamin: Ciprofloxacin bắt trúng Viên Canxi & Sắt trong Tủ Đồ...");
  const ciproAlert = medAudit.foodDrugAlerts.find((f) =>
    f.medicationName.includes("Ciprofloxacin")
  );
  assert.ok(ciproAlert);
  assert.equal(ciproAlert.severity, "RED");
  assert.ok(ciproAlert.matchedInMyShelf.some((n) => n.includes("Canxi")));
  assert.ok(ciproAlert.matchedInMyShelf.some((n) => n.includes("Sắt")));

  console.log("⛔ [53/56] Kiểm tra Chống chỉ định Thuốc theo Hồ sơ: Mẹ bầu dùng Ibuprofen/Doxycycline & G6PD dùng Ciprofloxacin...");
  const pregContra = auditMedicationCabinet({
    medications: [
      {
        id: "mp1",
        profileId: "p1",
        brandName: "Ibuprofen 400mg",
        activeSubstancesText: "Ibuprofen 400mg",
        addedAt: new Date().toISOString(),
      },
      {
        id: "mp2",
        profileId: "p1",
        brandName: "Doxycycline 100mg",
        activeSubstancesText: "Doxycycline 100mg",
        addedAt: new Date().toISOString(),
      },
    ],
    shelfItems: [],
    profile: TEST_PROFILES[0], // Mẹ bầu
  });
  assert.equal(pregContra.profileContraindications.length, 2);

  const g6pdContra = auditMedicationCabinet({
    medications: [coldMeds[2]], // Ciprofloxacin
    shelfItems: [],
    profile: glutenProfile[0], // Thiếu men G6PD
  });
  assert.equal(g6pdContra.profileContraindications.length, 1);

  console.log("🛒 [54/56] Kiểm tra Cảnh báo Ngược ở Siêu thị: Ông Nội uống Amlodipine quét Nước Bưởi -> ĐỎ; Uống Ciprofloxacin quét Sữa -> Cảnh báo cách ly...");
  const grandpaActiveMeds = [
    {
      id: "gp_med_1",
      profileId: "grandpa_bp",
      brandName: "Amlodipine 5mg",
      activeSubstancesText: "Amlodipine 5mg",
      addedAt: new Date().toISOString(),
    },
  ];
  const grapefruitScan = enrichScanWithActiveMedications(
    {
      is_readable: true,
      product_name: "Nước Ép Bưởi Hồng Nguyên Chất",
      product_category: "Đồ uống",
      detected_ingredients: ["Nước ép bưởi chùm (Grapefruit 100%)"],
      profile_results: [
        {
          profile_id: "grandpa_bp",
          profile_name: "Ông Nội",
          status: "GREEN",
          main_reason: "Ít muối Natri",
          advice: "Dùng được",
          matched_substances: [],
        },
      ],
    },
    [seniorAndBabyProfiles[0]],
    grandpaActiveMeds
  );
  assert.equal(grapefruitScan.profile_results[0].status, "RED");
  assert.ok(
    grapefruitScan.profile_results[0].matched_substances.some((m) =>
      m.name.includes("Amlodipine")
    )
  );

  const milkWhileOnCipro = enrichScanWithActiveMedications(
    {
      is_readable: true,
      product_name: "Sữa Tươi Vinamilk",
      product_category: "Sữa",
      detected_ingredients: ["Sữa bò tươi 96%"],
      profile_results: [
        {
          profile_id: "p3",
          profile_name: "Ông xã",
          status: "GREEN",
          main_reason: "Không dị ứng sữa",
          advice: "Dùng bình thường",
          matched_substances: [],
        },
      ],
    },
    [adultProfile],
    coldMeds
  );
  assert.equal(milkWhileOnCipro.profile_results[0].status, "YELLOW");
  assert.ok(milkWhileOnCipro.profile_results[0].advice.includes("2–3 TIẾNG"));

  console.log("💊 [55/56] Kiểm tra Quét vỉ thuốc mới (Hapacol) khi Tủ Thuốc đã có Panadol -> Báo ĐỎ Trùng Paracetamol ngay trên màn hình Kết quả...");
  const newPillScan = enrichScanWithActiveMedications(
    {
      is_readable: true,
      product_name: "Viên sủi Hapacol 500",
      product_category: "Thuốc hạ sốt",
      detected_ingredients: ["Paracetamol 500mg"],
      profile_results: [
        {
          profile_id: "p3",
          profile_name: "Ông xã",
          status: "GREEN",
          main_reason: "Không dị ứng tá dược",
          advice: "Uống khi sốt",
          matched_substances: [],
        },
      ],
    },
    [adultProfile],
    [coldMeds[0]] // Panadol Extra đang có trong Tủ Thuốc
  );
  assert.equal(newPillScan.profile_results[0].status, "RED");
  assert.ok(
    newPillScan.profile_results[0].matched_substances[0].name.includes(
      "Trùng hoạt chất thuốc"
    )
  );

  console.log("📸 [56/56] Kiểm tra Lưu trữ Tủ Thuốc AsyncStorage & Đọc ảnh Vỉ Thuốc qua Backend Proxy ('taskType: pill')...");
  await saveMedications(coldMeds);
  const reloadedMeds = await loadMedications();
  assert.equal(reloadedMeds.length, 3);

  let pillTaskReceived = "";
  globalThis.fetch = async (_url, init) => {
    const reqBody = JSON.parse(String(init?.body || "{}"));
    pillTaskReceived = reqBody.taskType;
    return new Response(
      JSON.stringify({
        is_readable: true,
        medications: [
          {
            brandName: "Augmentin 625mg",
            activeSubstancesText: "Amoxicillin 500mg, Clavulanic Acid 125mg",
            dosageNote: "Uống đầu bữa ăn",
          },
        ],
      }),
      { status: 200 }
    );
  };
  try {
    const extractedPills = await extractMedicationsFromPhotoWithGemini({
      apiKey: "",
      proxyUrl: "https://safescan-proxy.vercel.app",
      base64Data: "FAKE_BLISTER_IMG",
    });
    assert.equal(pillTaskReceived, "pill");
    assert.equal(extractedPills.length, 1);
    assert.equal(extractedPills[0].brandName, "Augmentin 625mg");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("✅ TẤT CẢ 56 BÀI KIỂM THỬ (BAO GỒM TRÙNG HOẠT CHẤT THUỐC & TƯƠNG KỴ THUỐC – THỰC PHẨM) ĐỀU PASS 100%!");
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
