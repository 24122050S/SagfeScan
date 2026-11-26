import React, { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  AppSettings,
  BattleComparisonResult,
  BattleSlotInput,
  MedicationItem,
  MenuScanResponse,
  NutritionFactsData,
  ReactionLogEntry,
  ScanAnalysisResponse,
  ScanHistoryItem,
  ScanStatus,
  ShelfCategory,
  ShelfItem,
  TargetSelection,
  UserProfile,
} from "./src/types/safescan";
import { DEFAULT_PROFILES, DemoProductSample } from "./src/lib/presets";
import {
  addHistoryItem,
  clearHistory,
  deleteHistoryItem,
  loadHistory,
  loadMedications,
  loadProfiles,
  loadReactionLogs,
  loadSettings,
  loadShelfItems,
  resetDefaultProfiles,
  saveMedications,
  saveProfiles,
  saveReactionLogs,
  saveSettings,
  saveShelfItems,
} from "./src/lib/storage";
import { analyzeLabelWithGemini } from "./src/lib/geminiService";
import {
  analyzeIngredientsTextSmart,
  lookupProductByBarcode,
} from "./src/lib/barcodeService";
import {
  lookupAndEvaluateHybridBarcode,
  saveToHybridBarcodeCache,
} from "./src/lib/hybridBarcodeCache";
import { runSideBySideBattle } from "./src/lib/battleService";
import {
  analyzeMenuByDishQueryOrSample,
  analyzeMenuImageWithGemini,
} from "./src/lib/menuTravelService";
import { inferDefaultPaoMonths } from "./src/lib/paoAndReminderService";
import { enrichScanWithActiveMedications } from "./src/lib/drugInteractionService";
import { ensureNotificationForegroundHandler } from "./src/lib/localNotificationBridge";
import { isScanCancelledError } from "./src/lib/networkResilience";
import { analyzeDemoSampleLocally } from "./src/lib/demoAnalyzer";
import ScannerScreen, {
  CapturedMobileImage,
  PendingBarcodeContribution,
} from "./src/screens/ScannerScreen";
import BattleScreen from "./src/screens/BattleScreen";
import MenuTravelScreen from "./src/screens/MenuTravelScreen";
import ProfilesScreen from "./src/screens/ProfilesScreen";
import ResultScreen from "./src/screens/ResultScreen";
import ShelfAndDetectiveScreen from "./src/screens/ShelfAndDetectiveScreen";
import SettingsModal from "./src/components/SettingsModal";
import TextIngredientsModal from "./src/components/TextIngredientsModal";
import ErrorBoundary from "./src/components/ErrorBoundary";

type TabKey = "scan" | "battle" | "menu" | "shelf" | "profiles";

function computeOverallStatus(analysis: ScanAnalysisResponse): ScanStatus {
  const list = analysis.profile_results || [];
  if (list.some((r) => r.status === "RED")) return "RED";
  if (list.some((r) => r.status === "YELLOW")) return "YELLOW";
  return "GREEN";
}

function SafeScanMainApp() {
  const [activeTab, setActiveTab] = useState<TabKey>("scan");
  const [profiles, setProfiles] = useState<UserProfile[]>(DEFAULT_PROFILES);
  const [selectedTarget, setSelectedTarget] =
    useState<TargetSelection>("ALL_FAMILY");
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [shelfItems, setShelfItems] = useState<ShelfItem[]>([]);
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [reactionLogs, setReactionLogs] = useState<ReactionLogEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    apiKey: "",
    model: "gemini-flash-latest",
  });

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanStatusMessage, setScanStatusMessage] = useState<string | null>(
    null
  );
  const [currentResult, setCurrentResult] = useState<{
    analysis: ScanAnalysisResponse;
    thumbnailUri?: string;
  } | null>(null);

  // State cho Chế độ "Đặt Lên Bàn Cân" (Side-by-Side Battle)
  const [battleSlotA, setBattleSlotA] = useState<BattleSlotInput | null>(null);
  const [battleSlotB, setBattleSlotB] = useState<BattleSlotInput | null>(null);
  const [battleResult, setBattleResult] =
    useState<BattleComparisonResult | null>(null);
  const [isComparingBattle, setIsComparingBattle] = useState(false);
  const [battleStatusMessage, setBattleStatusMessage] = useState<string | null>(
    null
  );

  // State cho Chế độ Quét Thực Đơn Nhà Hàng & Du Lịch (Menu & Travel Mode)
  const [menuResult, setMenuResult] = useState<MenuScanResponse | null>(null);
  const [isScanningMenu, setIsScanningMenu] = useState(false);
  const [menuStatusMessage, setMenuStatusMessage] = useState<string | null>(
    null
  );
  const [pendingBarcode, setPendingBarcode] =
    useState<PendingBarcodeContribution | null>(null);

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [textModalOpen, setTextModalOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightLockRef = useRef(false);

  useEffect(() => {
    ensureNotificationForegroundHandler();
    (async () => {
      const [
        storedProfiles,
        storedHistory,
        storedSettings,
        storedShelf,
        storedMeds,
        storedReactions,
      ] = await Promise.all([
        loadProfiles(),
        loadHistory(),
        loadSettings(),
        loadShelfItems(),
        loadMedications(),
        loadReactionLogs(),
      ]);
      setProfiles(storedProfiles);
      setSelectedTarget(
        storedProfiles.length > 1
          ? "ALL_FAMILY"
          : storedProfiles[0]?.id || "ALL_FAMILY"
      );
      setHistory(storedHistory);
      setSettings(storedSettings);
      setShelfItems(storedShelf);
      setMedications(storedMeds);
      setReactionLogs(storedReactions);
    })();

    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const hasApiKey = Boolean(
    settings.apiKey.trim() || (settings.proxyUrl || "").trim()
  );

  const handleCancelAnalyze = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    inFlightLockRef.current = false;
    setIsAnalyzing(false);
    setIsComparingBattle(false);
    setIsScanningMenu(false);
    setScanStatusMessage(null);
    setBattleStatusMessage(null);
    setMenuStatusMessage(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
  };

  const handleSaveProfiles = async (next: UserProfile[]) => {
    setProfiles(next);
    await saveProfiles(next);
    if (
      selectedTarget !== "ALL_FAMILY" &&
      !next.some((p) => p.id === selectedTarget)
    ) {
      setSelectedTarget(next[0]?.id || "ALL_FAMILY");
    }
  };

  const handleResetProfiles = async () => {
    const defaults = await resetDefaultProfiles();
    setProfiles(defaults);
    setSelectedTarget("ALL_FAMILY");
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleSaveShelfFromResult = async (
    analysis: ScanAnalysisResponse,
    profileId: string
  ) => {
    const catLower = `${analysis.product_name} ${analysis.product_category}`.toLowerCase();
    const inferredCategory: ShelfCategory =
      catLower.includes("vitamin") ||
        catLower.includes("viên") ||
        catLower.includes("bổ sung") ||
        catLower.includes("sắt") ||
        catLower.includes("canxi") ||
        catLower.includes("kẽm")
        ? "supplement"
        : catLower.includes("thực phẩm") ||
          catLower.includes("sữa tươi") ||
          catLower.includes("bánh")
          ? "food_daily"
          : "skincare";

    const joinedIng = (analysis.detected_ingredients || []).join(", ");
    const nowIso = new Date().toISOString();
    const newItem: ShelfItem = {
      id: `shelf_${Date.now()}`,
      profileId: profileId || profiles[0]?.id || "p1",
      name: analysis.product_name,
      category: inferredCategory,
      ingredientsText: joinedIng,
      ingredientsList: analysis.detected_ingredients || [],
      addedAt: nowIso,
      openedAt: nowIso,
      paoMonths: inferDefaultPaoMonths(
        analysis.product_name,
        inferredCategory,
        joinedIng
      ),
    };
    const next = [newItem, ...shelfItems];
    setShelfItems(next);
    await saveShelfItems(next);
  };

  const handleAddSuspectAllergyToProfile = async (
    profileId: string,
    allergyName: string
  ) => {
    const next = profiles.map((p) => {
      if (p.id !== profileId) return p;
      if (p.allergies.includes(allergyName)) return p;
      return {
        ...p,
        allergies: [...p.allergies, allergyName],
      };
    });
    setProfiles(next);
    await saveProfiles(next);
  };

  const resolveTargetProfiles = () => {
    if (selectedTarget === "ALL_FAMILY") {
      return {
        list: profiles,
        label: `Cả nhà (${profiles.length} người)`,
        isFamily: true,
      };
    }
    const found = profiles.find((p) => p.id === selectedTarget) || profiles[0];
    return {
      list: found ? [found] : profiles,
      label: found ? found.name : "Cá nhân",
      isFamily: false,
    };
  };

  const saveResultToHistory = async (
    analysis: ScanAnalysisResponse,
    thumbnailUri: string | undefined,
    targetLabel: string,
    isFamily: boolean
  ) => {
    if (!analysis.is_readable) return;
    const newItem: ScanHistoryItem = {
      id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: new Date().toISOString(),
      target_label: targetLabel,
      is_family_mode: isFamily,
      thumbnail_uri: thumbnailUri,
      overall_status: computeOverallStatus(analysis),
      analysis,
    };
    const updated = await addHistoryItem(newItem);
    setHistory(updated);
  };

  const handleAnalyzePhoto = async (image: CapturedMobileImage) => {
    if (inFlightLockRef.current) return;

    if (!hasApiKey) {
      Alert.alert(
        "Chưa nhập Gemini API Key",
        "Để đọc chữ từ ảnh chụp Camera, bạn có thể nhập khóa Gemini miễn phí — hoặc dùng 'Quét Mã Vạch' / 'Dán Chữ Offline' hoàn toàn không cần API Key!",
        [
          {
            text: "Dán chữ Offline",
            onPress: () => setTextModalOpen(true),
          },
          { text: "Nhập API Key", onPress: () => setSettingsModalOpen(true) },
          { text: "Đóng", style: "cancel" },
        ]
      );
      return;
    }

    const { list: targetProfiles, label, isFamily } = resolveTargetProfiles();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightLockRef.current = true;
    const extraBase64List =
      image.extraFrames?.map((f) => f.base64Data).filter(Boolean) || [];
    setScanStatusMessage(
      extraBase64List.length > 0
        ? `AI đang ghép nối ${extraBase64List.length + 1} góc nhãn cong thân chai...`
        : "AI đang bóc tách nhãn..."
    );
    setIsAnalyzing(true);

    try {
      let analysis = await analyzeLabelWithGemini({
        apiKey: settings.apiKey,
        proxyUrl: settings.proxyUrl,
        model: settings.model,
        base64Data: image.base64Data,
        extraBase64Images: extraBase64List,
        mimeType: "image/jpeg",
        profiles: targetProfiles,
        signal: controller.signal,
        onStatusUpdate: (msg) => setScanStatusMessage(msg),
      });

      if (controller.signal.aborted) return;

      // Nếu đang chụp đóng góp mới hoặc cập nhật bao bì mới cho Mã Vạch Cộng Đồng -> lưu vào Hybrid Cache!
      if (pendingBarcode && analysis.is_readable) {
        const savedRec = await saveToHybridBarcodeCache({
          barcode: pendingBarcode.barcode,
          analysis,
          proxyUrl: settings.proxyUrl,
        });
        analysis = {
          ...analysis,
          barcode: pendingBarcode.barcode,
          cache_revision: savedRec?.revision || 1,
        };
        setPendingBarcode(null);
      }

      analysis = enrichScanWithActiveMedications(
        analysis,
        targetProfiles,
        medications
      );

      setCurrentResult({
        analysis,
        thumbnailUri: image.thumbnailUri,
      });
      await saveResultToHistory(
        analysis,
        image.thumbnailUri,
        label,
        isFamily
      );
    } catch (err) {
      if (isScanCancelledError(err) || controller.signal.aborted) {
        return;
      }
      Alert.alert(
        "Không thể phân tích nhãn",
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi gọi Gemini Vision API."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightLockRef.current = false;
      setIsAnalyzing(false);
      setScanStatusMessage(null);
    }
  };

  const handleStartBattleCompare = async (
    a: BattleSlotInput,
    b: BattleSlotInput
  ) => {
    if (inFlightLockRef.current) return;

    const needsVisionKey =
      (a.sourceType === "camera" && !a.precomputedAnalysis) ||
      (b.sourceType === "camera" && !b.precomputedAnalysis);

    if (needsVisionKey && !hasApiKey) {
      Alert.alert(
        "Cần API Key cho ảnh chụp bao bì",
        "Để AI đọc chữ trực tiếp trên ảnh chụp vỏ hộp, bạn hãy nhập khóa Gemini miễn phí (hoặc chọn sản phẩm từ Kho SP Việt Nam / 3 Cặp Đấu Mẫu để so sánh Offline không cần Key).",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Nhập API Key", onPress: () => setSettingsModalOpen(true) },
        ]
      );
      return;
    }

    const { list: targetProfiles, label, isFamily } = resolveTargetProfiles();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightLockRef.current = true;
    setBattleStatusMessage("Đang đặt 2 sản phẩm lên bàn cân đối chiếu...");
    setIsComparingBattle(true);

    try {
      const result = await runSideBySideBattle({
        slotA: a,
        slotB: b,
        profiles: targetProfiles,
        apiKey: settings.apiKey,
        proxyUrl: settings.proxyUrl,
        model: settings.model,
        signal: controller.signal,
        onStatusUpdate: (msg) => setBattleStatusMessage(msg),
      });

      if (controller.signal.aborted) return;

      setBattleResult(result);

      // Lưu món thắng cuộc (hoặc cả 2) vào lịch sử để tra lại sau
      await saveResultToHistory(
        result.sideA.analysis,
        result.sideA.thumbnailUri,
        label,
        isFamily
      );
      await saveResultToHistory(
        result.sideB.analysis,
        result.sideB.thumbnailUri,
        label,
        isFamily
      );
    } catch (err) {
      if (isScanCancelledError(err) || controller.signal.aborted) return;
      Alert.alert(
        "Chưa thể phân thắng bại",
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi đối chiếu 2 sản phẩm."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightLockRef.current = false;
      setIsComparingBattle(false);
      setBattleStatusMessage(null);
    }
  };

  const handlePinToBattleFromResult = (
    analysis: ScanAnalysisResponse,
    thumbnailUri?: string
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    setBattleSlotA({
      id: `pinned_${Date.now()}`,
      sourceType: "existing_scan",
      labelHint: analysis.product_name,
      previewUri: thumbnailUri,
      precomputedAnalysis: analysis,
    });
    setBattleSlotB(null);
    setBattleResult(null);
    setActiveTab("battle");
  };

  const handleScanMenuPhotoBase64 = async (base64Data: string) => {
    if (inFlightLockRef.current) return;

    if (!hasApiKey) {
      Alert.alert(
        "Cần Gemini API Key để dịch ảnh Menu",
        "Để AI đọc và dịch trực tiếp trang thực đơn chữ nước ngoài trong ảnh, bạn hãy nhập khóa Gemini miễn phí hoặc Proxy URL (hoặc gõ tên món / chọn 4 Thực Đơn Mẫu bên dưới để tra cứu Offline ngay!).",
        [
          { text: "Để sau", style: "cancel" },
          { text: "Nhập API Key", onPress: () => setSettingsModalOpen(true) },
        ]
      );
      return;
    }

    const { list: targetProfiles } = resolveTargetProfiles();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightLockRef.current = true;
    setMenuStatusMessage("AI đang dịch thực đơn & soi gia vị nấu ẩn...");
    setIsScanningMenu(true);

    try {
      const res = await analyzeMenuImageWithGemini({
        apiKey: settings.apiKey,
        proxyUrl: settings.proxyUrl,
        model: settings.model,
        base64Data,
        profiles: targetProfiles,
        signal: controller.signal,
        onStatusUpdate: (msg) => setMenuStatusMessage(msg),
      });

      if (controller.signal.aborted) return;
      setMenuResult(res);
    } catch (err) {
      if (isScanCancelledError(err) || controller.signal.aborted) return;
      Alert.alert(
        "Không thể đọc thực đơn",
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi phân tích thực đơn."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightLockRef.current = false;
      setIsScanningMenu(false);
      setMenuStatusMessage(null);
    }
  };

  const handleSearchDishOrSample = ({
    queryText,
    sampleMenuId,
  }: {
    queryText?: string;
    sampleMenuId?: string;
  }) => {
    const { list: targetProfiles } = resolveTargetProfiles();
    const res = analyzeMenuByDishQueryOrSample({
      queryText,
      sampleMenuId,
      profiles: targetProfiles,
    });
    setMenuResult(res);
  };

  const handleBarcodeDetected = async (barcode: string) => {
    if (inFlightLockRef.current) return;

    const { list: targetProfiles, label, isFamily } = resolveTargetProfiles();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightLockRef.current = true;
    setScanStatusMessage(`Đang kiểm tra Cache Mã Vạch Cộng Đồng (${barcode})...`);
    setIsAnalyzing(true);

    try {
      // 1. Ưu tiên kiểm tra Bộ nhớ đệm Mã Vạch Cộng Đồng (< 0.3s, Chi phí AI = $0!)
      const hybridHit = await lookupAndEvaluateHybridBarcode({
        rawBarcode: barcode,
        profiles: targetProfiles,
        proxyUrl: settings.proxyUrl,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (hybridHit) {
        const enrichedHit = enrichScanWithActiveMedications(
          hybridHit,
          targetProfiles,
          medications
        );
        setCurrentResult({ analysis: enrichedHit });
        await saveResultToHistory(enrichedHit, undefined, label, isFamily);
        return;
      }

      // 2. Tra tiếp Kho SP Việt Nam & OpenFoodFacts / OpenBeautyFacts
      setScanStatusMessage(`Đang tra cứu mã vạch ${barcode}...`);
      const info = await lookupProductByBarcode(barcode, controller.signal);
      if (controller.signal.aborted) return;

      if (!info.found) {
        inFlightLockRef.current = false;
        setIsAnalyzing(false);
        setScanStatusMessage(null);
        Alert.alert(
          `Mã vạch mới (${barcode})`,
          "Chưa có ai chụp sản phẩm này lên Kho Cộng Đồng. Bạn hãy chụp nhãn 1 lần (hỗ trợ cả chụp xoay 2–3 góc chai tròn) để lưu giúp cộng đồng — từ lần sau quét mã này chỉ mất 0.2s!",
          [
            {
              text: "Ghim mã & Chụp nhãn ngay",
              onPress: () => {
                setPendingBarcode({
                  barcode,
                  isFormulaUpdate: false,
                });
                setCurrentResult(null);
              },
            },
            {
              text: "Dán chữ thành phần",
              onPress: () => {
                setPendingBarcode({
                  barcode,
                  isFormulaUpdate: false,
                });
                setTextModalOpen(true);
              },
            },
            { text: "Đóng", style: "cancel" },
          ]
        );
        return;
      }

      setScanStatusMessage("Đã tìm thấy sản phẩm — đang đối chiếu hồ sơ...");
      const analysis = await analyzeIngredientsTextSmart({
        ingredientsText: info.ingredientsText,
        productName: info.productName,
        productCategory: info.category,
        allergenTags: info.allergenTags,
        nutritionFacts: info.nutritionFacts,
        profiles: targetProfiles,
        apiKey: settings.apiKey,
        model: settings.model,
        barcode: info.barcode,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      // Lưu luôn vào Hybrid Barcode Cache để các lần quét sau khớp ngay < 0.1s Offline ($0 AI)!
      await saveToHybridBarcodeCache({
        barcode: info.barcode,
        analysis,
        proxyUrl: settings.proxyUrl,
      });

      const finalBarcodeAnalysis = enrichScanWithActiveMedications(
        analysis,
        targetProfiles,
        medications
      );

      setCurrentResult({
        analysis: finalBarcodeAnalysis,
        thumbnailUri: info.imageUrl,
      });
      await saveResultToHistory(
        finalBarcodeAnalysis,
        info.imageUrl,
        label,
        isFamily
      );
    } catch (err) {
      if (isScanCancelledError(err) || controller.signal.aborted) return;
      Alert.alert(
        "Không thể tra mã vạch",
        err instanceof Error
          ? err.message
          : "Lỗi kết nối kho dữ liệu mã vạch."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightLockRef.current = false;
      setIsAnalyzing(false);
      setScanStatusMessage(null);
    }
  };

  const handleAnalyzePastedText = async ({
    productName,
    productCategory,
    ingredientsText,
    nutritionFacts,
    preferOffline,
    isCatalogItem,
  }: {
    productName: string;
    productCategory?: string;
    ingredientsText: string;
    nutritionFacts?: NutritionFactsData;
    preferOffline: boolean;
    isCatalogItem?: boolean;
  }) => {
    if (inFlightLockRef.current) return;

    const { list: targetProfiles, label, isFamily } = resolveTargetProfiles();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightLockRef.current = true;
    setScanStatusMessage(
      preferOffline
        ? "Đang đối chiếu từ điển >200 chất Offline..."
        : "AI đang phân tích bảng thành phần..."
    );
    setIsAnalyzing(true);

    try {
      let analysis = await analyzeIngredientsTextSmart({
        ingredientsText,
        productName,
        productCategory:
          productCategory ||
          (preferOffline
            ? "Quét Từ Điển Offline"
            : "Kiểm tra mua sắm Online"),
        nutritionFacts,
        profiles: targetProfiles,
        apiKey: settings.apiKey,
        model: settings.model,
        preferOffline,
        modeOverride: isCatalogItem ? "catalog" : undefined,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      if (pendingBarcode && !isCatalogItem && analysis.is_readable) {
        const savedRec = await saveToHybridBarcodeCache({
          barcode: pendingBarcode.barcode,
          analysis,
          proxyUrl: settings.proxyUrl,
        });
        analysis = {
          ...analysis,
          barcode: pendingBarcode.barcode,
          cache_revision: savedRec?.revision || 1,
        };
        setPendingBarcode(null);
      }

      analysis = enrichScanWithActiveMedications(
        analysis,
        targetProfiles,
        medications
      );

      setCurrentResult({ analysis });
      await saveResultToHistory(analysis, undefined, label, isFamily);
    } catch (err) {
      if (isScanCancelledError(err) || controller.signal.aborted) return;
      Alert.alert(
        "Lỗi phân tích văn bản",
        err instanceof Error ? err.message : "Đã xảy ra sự cố không xác định."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightLockRef.current = false;
      setIsAnalyzing(false);
      setScanStatusMessage(null);
    }
  };

  const handleRunDemoSample = async (sample: DemoProductSample) => {
    if (inFlightLockRef.current) return;
    const { list: targetProfiles, label, isFamily } = resolveTargetProfiles();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightLockRef.current = true;
    setScanStatusMessage("Đang đối chiếu nhãn mẫu...");
    setIsAnalyzing(true);

    const t0 = Date.now();
    await new Promise((r) => setTimeout(r, 550));
    if (controller.signal.aborted) {
      inFlightLockRef.current = false;
      setIsAnalyzing(false);
      setScanStatusMessage(null);
      return;
    }

    const simulated = analyzeDemoSampleLocally(sample, targetProfiles);
    const finalAnalysis: ScanAnalysisResponse = enrichScanWithActiveMedications(
      {
        ...simulated,
        duration_ms: Date.now() - t0,
      },
      targetProfiles,
      medications
    );
    inFlightLockRef.current = false;
    setIsAnalyzing(false);
    setScanStatusMessage(null);
    setCurrentResult({ analysis: finalAnalysis });
    await saveResultToHistory(finalAnalysis, undefined, label, isFamily);
  };

  const handleSimulateBlurry = () => {
    setCurrentResult({
      analysis: {
        is_readable: false,
        unreadable_reason:
          "Ảnh bao bì bị rung nhòe và nghiêng góc lớn khiến dòng chữ Thành phần (Ingredients) không thể đọc chính xác. Vui lòng giữ thẳng điện thoại cách vỏ hộp 10–15cm và chụp lại.",
        product_name: "",
        product_category: "",
        detected_ingredients: [],
        profile_results: [],
      },
    });
  };

  const switchTab = (tab: TabKey) => {
    Haptics.selectionAsync().catch(() => { });
    setActiveTab(tab);
  };

  return (
    <SafeAreaView style={styles.safeRoot} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />

      {/* Top App Bar */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => {
            setActiveTab("scan");
            setCurrentResult(null);
          }}
          style={styles.brandRow}
        >
          <View style={styles.logoBadge}>
            <Ionicons name="shield-checkmark" size={20} color="#ffffff" />
          </View>
          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.brandTitle}>SafeScan AI</Text>
              <View style={styles.speedTag}>
                <Text style={styles.speedTagText}>3s</Text>
              </View>
            </View>
            <Text style={styles.brandSub}>
              Bao bì • Bàn Cân • Thực Đơn Du Lịch
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setSettingsModalOpen(true)}
          style={[
            styles.apiBtn,
            hasApiKey ? styles.apiBtnReady : styles.apiBtnMissing,
          ]}
        >
          <View
            style={[
              styles.apiDot,
              { backgroundColor: hasApiKey ? "#10b981" : "#f59e0b" },
            ]}
          />
          <Ionicons
            name="key-outline"
            size={15}
            color={hasApiKey ? "#065f46" : "#92400e"}
          />
          <Text
            style={[
              styles.apiBtnText,
              { color: hasApiKey ? "#065f46" : "#92400e" },
            ]}
          >
            {hasApiKey ? "AI Sẵn sàng" : "API Key"}
          </Text>
        </Pressable>
      </View>

      {/* Main Content Area */}
      <View style={{ flex: 1 }}>
        <ErrorBoundary
          onResetApp={() => {
            handleCancelAnalyze();
            setCurrentResult(null);
            setBattleResult(null);
            setActiveTab("scan");
          }}
        >
          {activeTab === "scan" &&
            (currentResult ? (
              <ResultScreen
                analysis={currentResult.analysis}
                thumbnailUri={currentResult.thumbnailUri}
                profiles={profiles}
                shopeeAffiliateId={settings.shopeeAffiliateId}
                lazadaAffiliateId={settings.lazadaAffiliateId}
                autoSpeakResult={Boolean(settings.autoSpeakResult)}
                seniorLargeText={Boolean(settings.seniorLargeText)}
                onUpdateAccessibility={(patch) =>
                  handleSaveSettings({ ...settings, ...patch })
                }
                onScanAnother={() => setCurrentResult(null)}
                onCompareWithAnother={handlePinToBattleFromResult}
                onSaveToShelf={handleSaveShelfFromResult}
                onRefreshBarcodeFormula={(bc) => {
                  Haptics.impactAsync(
                    Haptics.ImpactFeedbackStyle.Medium
                  ).catch(() => { });
                  setPendingBarcode({
                    barcode: bc,
                    isFormulaUpdate: true,
                  });
                  setCurrentResult(null);
                }}
              />
            ) : (
              <ScannerScreen
                profiles={profiles}
                selectedTarget={selectedTarget}
                onSelectTarget={setSelectedTarget}
                isAnalyzing={isAnalyzing}
                statusMessage={scanStatusMessage}
                hasApiKey={hasApiKey}
                pendingBarcode={pendingBarcode}
                onClearPendingBarcode={() => setPendingBarcode(null)}
                onAnalyzePhoto={handleAnalyzePhoto}
                onBarcodeDetected={handleBarcodeDetected}
                onOpenTextPasteModal={() => setTextModalOpen(true)}
                onCancelAnalyze={handleCancelAnalyze}
                onRunDemoSample={handleRunDemoSample}
                onSimulateBlurry={handleSimulateBlurry}
                onOpenProfilesTab={() => switchTab("profiles")}
              />
            ))}

          {activeTab === "battle" && (
            <BattleScreen
              profiles={profiles}
              selectedTarget={selectedTarget}
              onSelectTarget={setSelectedTarget}
              slotA={battleSlotA}
              slotB={battleSlotB}
              onChangeSlotA={setBattleSlotA}
              onChangeSlotB={setBattleSlotB}
              battleResult={battleResult}
              onClearBattleResult={() => setBattleResult(null)}
              isComparing={isComparingBattle}
              statusMessage={battleStatusMessage}
              hasApiKey={hasApiKey}
              shopeeAffiliateId={settings.shopeeAffiliateId}
              lazadaAffiliateId={settings.lazadaAffiliateId}
              onStartCompare={handleStartBattleCompare}
              onCancelCompare={handleCancelAnalyze}
              onInspectSingleResult={(analysis, thumbnailUri) => {
                setCurrentResult({ analysis, thumbnailUri });
                setActiveTab("scan");
              }}
            />
          )}

          {activeTab === "menu" && (
            <MenuTravelScreen
              profiles={profiles}
              selectedTarget={selectedTarget}
              onSelectTarget={setSelectedTarget}
              hasApiKey={hasApiKey}
              isScanningMenu={isScanningMenu}
              statusMessage={menuStatusMessage}
              menuResult={menuResult}
              onClearMenuResult={() => setMenuResult(null)}
              onScanMenuPhotoBase64={handleScanMenuPhotoBase64}
              onSearchDishOrSample={handleSearchDishOrSample}
              onCancelMenuScan={handleCancelAnalyze}
            />
          )}

          {activeTab === "shelf" && (
            <ShelfAndDetectiveScreen
              profiles={profiles}
              shelfItems={shelfItems}
              onSaveShelfItems={async (next) => {
                setShelfItems(next);
                await saveShelfItems(next);
              }}
              medications={medications}
              onSaveMedications={async (next) => {
                setMedications(next);
                await saveMedications(next);
              }}
              hasApiKey={hasApiKey}
              apiKey={settings.apiKey}
              proxyUrl={settings.proxyUrl}
              model={settings.model}
              onOpenApiSettings={() => setSettingsModalOpen(true)}
              reactionLogs={reactionLogs}
              onSaveReactionLogs={async (next) => {
                setReactionLogs(next);
                await saveReactionLogs(next);
              }}
              onAddAllergyToProfile={handleAddSuspectAllergyToProfile}
              history={history}
              onSelectHistoryItem={(item) => {
                setCurrentResult({
                  analysis: item.analysis,
                  thumbnailUri: item.thumbnail_uri,
                });
                setActiveTab("scan");
              }}
              onDeleteHistoryItem={async (id) => {
                const next = await deleteHistoryItem(id);
                setHistory(next);
              }}
              onClearAllHistory={async () => {
                await clearHistory();
                setHistory([]);
              }}
              onGoToScan={() => {
                setCurrentResult(null);
                setActiveTab("scan");
              }}
            />
          )}

          {activeTab === "profiles" && (
            <ProfilesScreen
              profiles={profiles}
              webBaseUrl={settings.proxyUrl || "https://safescan-ai.vercel.app"}
              onSaveProfiles={handleSaveProfiles}
              onResetDefaults={handleResetProfiles}
            />
          )}
        </ErrorBoundary>
      </View>

      {/* Native Bottom Navigation Tab Bar (4 Tabs cân đối) */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomBarSafe}>
        <View style={styles.bottomTabBar}>
          <Pressable
            onPress={() => switchTab("scan")}
            style={styles.tabItem}
          >
            <Ionicons
              name={activeTab === "scan" ? "scan" : "scan-outline"}
              size={21}
              color={activeTab === "scan" ? "#059669" : "#64748b"}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === "scan" && styles.tabLabelActive,
              ]}
            >
              Quét Nhãn
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchTab("battle")}
            style={styles.tabItem}
          >
            <Ionicons
              name={activeTab === "battle" ? "scale" : "scale-outline"}
              size={21}
              color={activeTab === "battle" ? "#059669" : "#64748b"}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === "battle" && styles.tabLabelActive,
              ]}
            >
              Bàn Cân
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchTab("menu")}
            style={styles.tabItem}
          >
            <Ionicons
              name={activeTab === "menu" ? "restaurant" : "restaurant-outline"}
              size={21}
              color={activeTab === "menu" ? "#059669" : "#64748b"}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === "menu" && styles.tabLabelActive,
              ]}
            >
              Thực Đơn
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchTab("shelf")}
            style={styles.tabItem}
          >
            <Ionicons
              name={activeTab === "shelf" ? "layers" : "layers-outline"}
              size={21}
              color={activeTab === "shelf" ? "#059669" : "#64748b"}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === "shelf" && styles.tabLabelActive,
              ]}
            >
              Tủ Đồ
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchTab("profiles")}
            style={styles.tabItem}
          >
            <Ionicons
              name={activeTab === "profiles" ? "id-card" : "id-card-outline"}
              size={21}
              color={activeTab === "profiles" ? "#059669" : "#64748b"}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === "profiles" && styles.tabLabelActive,
              ]}
            >
              Hồ Sơ ({profiles.length})
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <SettingsModal
        visible={settingsModalOpen}
        settings={settings}
        onClose={() => setSettingsModalOpen(false)}
        onSave={handleSaveSettings}
      />

      <TextIngredientsModal
        visible={textModalOpen}
        hasApiKey={hasApiKey}
        onClose={() => setTextModalOpen(false)}
        onSubmitText={handleAnalyzePastedText}
        onSubmitBarcodeManual={handleBarcodeDetected}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <SafeScanMainApp />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 16.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  speedTag: {
    backgroundColor: "#d1fae5",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  speedTagText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#065f46",
  },
  brandSub: {
    fontSize: 11,
    color: "#64748b",
  },
  apiBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  apiBtnReady: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  apiBtnMissing: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  apiDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  apiBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  bottomBarSafe: {
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  bottomTabBar: {
    flexDirection: "row",
    paddingTop: 7,
    paddingBottom: 5,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#64748b",
  },
  tabLabelActive: {
    color: "#059669",
    fontWeight: "800",
  },
});
