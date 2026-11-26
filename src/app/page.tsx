"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Download,
  History,
  KeyRound,
  ScanLine,
  ShieldCheck,
  Users,
  WifiOff,
} from "lucide-react";
import {
  AppSettings,
  ScanAnalysisResponse,
  ScanHistoryItem,
  ScanStatus,
  UserProfile,
} from "@/types/safescan";
import {
  addHistoryItem,
  clearHistory,
  deleteHistoryItem,
  loadHistory,
  loadProfiles,
  loadSettings,
  resetDefaultProfiles,
  saveProfiles,
  saveSettings,
} from "@/lib/storage";
import { DEFAULT_PROFILES, DemoProductSample } from "@/lib/presets";
import { ProcessedImageResult } from "@/lib/image-utils";
import { analyzeDemoSampleLocally } from "@/lib/demo-analyzer";
import ScannerPanel, { TargetSelection } from "@/components/ScannerPanel";
import ProfileManager from "@/components/ProfileManager";
import ResultDashboard from "@/components/ResultDashboard";
import HistoryPanel from "@/components/HistoryPanel";
import {
  ApiKeyModal,
  PwaInstallModal,
} from "@/components/SettingsAndPwaModals";

type ActiveTab = "scan" | "profiles" | "history";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function computeOverallStatus(analysis: ScanAnalysisResponse): ScanStatus {
  const list = analysis.profile_results || [];
  if (list.some((r) => r.status === "RED")) return "RED";
  if (list.some((r) => r.status === "YELLOW")) return "YELLOW";
  return "GREEN";
}

export default function HomePage() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("scan");

  const [profiles, setProfiles] = useState<UserProfile[]>(DEFAULT_PROFILES);
  const [selectedTarget, setSelectedTarget] = useState<TargetSelection>(
    DEFAULT_PROFILES[0].id
  );
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    apiKey: "",
    model: "gemini-flash-latest",
  });
  const [hasServerKey, setHasServerKey] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<{
    analysis: ScanAnalysisResponse;
    thumbnailUrl?: string;
  } | null>(null);

  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isPwaModalOpen, setIsPwaModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const storedProfiles = loadProfiles();
    const storedHistory = loadHistory();
    const storedSettings = loadSettings();

    setProfiles(storedProfiles);
    if (storedProfiles.length > 0) {
      setSelectedTarget(storedProfiles[0].id);
    }
    setHistory(storedHistory);
    setSettings(storedSettings);
    setIsOffline(!navigator.onLine);
    setHydrated(true);

    // Kiểm tra xem server có sẵn GEMINI_API_KEY trong .env.local hay không
    fetch("/api/analyze")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.hasServerKey) {
          setHasServerKey(true);
        }
      })
      .catch(() => {
        // Offline hoặc không truy cập được
      });

    // Đăng ký Service Worker cho PWA (Step 4.2)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("Service Worker registration skipped:", err);
      });
    }

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
    };
  }, []);

  const hasApiKeyConfigured = Boolean(settings.apiKey.trim() || hasServerKey);

  const handleUpdateProfiles = (next: UserProfile[]) => {
    setProfiles(next);
    saveProfiles(next);
    if (
      selectedTarget !== "ALL_FAMILY" &&
      !next.some((p) => p.id === selectedTarget)
    ) {
      setSelectedTarget(next[0]?.id || "ALL_FAMILY");
    }
  };

  const handleResetProfiles = () => {
    const defaults = resetDefaultProfiles();
    setProfiles(defaults);
    setSelectedTarget(defaults[0].id);
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    setErrorBanner(null);
  };

  const handleTriggerNativeInstall = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    setDeferredInstallPrompt(null);
    setIsPwaModalOpen(false);
  };

  const resolveTargetProfiles = (): {
    list: UserProfile[];
    label: string;
    isFamily: boolean;
  } => {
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

  const recordToHistory = (
    analysis: ScanAnalysisResponse,
    thumbnailDataUrl: string | undefined,
    targetLabel: string,
    isFamily: boolean
  ) => {
    if (!analysis.is_readable) return;
    const newItem: ScanHistoryItem = {
      id: `scan_${Date.now()}`,
      timestamp: new Date().toISOString(),
      target_label: targetLabel,
      is_family_mode: isFamily,
      thumbnail_data_url: thumbnailDataUrl,
      overall_status: computeOverallStatus(analysis),
      analysis,
    };
    const updated = addHistoryItem(newItem);
    setHistory(updated);
  };

  const handleAnalyzeImage = async (
    processed: ProcessedImageResult,
    demoSample?: DemoProductSample
  ) => {
    setErrorBanner(null);
    const { list: targetProfiles, label, isFamily } = resolveTargetProfiles();

    // Nếu người dùng chưa cấu hình API Key nhưng đang chọn Nhãn Mẫu Demo -> chạy bộ phân tích Demo mượt mà
    if (!hasApiKeyConfigured && demoSample) {
      setIsAnalyzing(true);
      const t0 = Date.now();
      await new Promise((r) => setTimeout(r, 950));
      const simulated = analyzeDemoSampleLocally(demoSample, targetProfiles);
      const finalResult: ScanAnalysisResponse = {
        ...simulated,
        duration_ms: Date.now() - t0,
      };
      setIsAnalyzing(false);
      setCurrentResult({
        analysis: finalResult,
        thumbnailUrl: processed.thumbnailDataUrl,
      });
      recordToHistory(
        finalResult,
        processed.thumbnailDataUrl,
        label,
        isFamily
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // Nếu chụp ảnh thực tế mà chưa có API Key
    if (!hasApiKeyConfigured) {
      setErrorBanner(
        "Để AI đọc ảnh thực tế vừa chụp, bạn hãy nhập khóa Gemini API miễn phí (chỉ mất 30 giây từ Google AI Studio) hoặc chọn 1 trong 3 Nhãn Bao Bì Mẫu bên dưới để trải nghiệm thử ngay."
      );
      setIsApiModalOpen(true);
      return;
    }

    if (isOffline) {
      setErrorBanner(
        "Thiết bị đang ngoại tuyến (Offline). Không thể gửi ảnh tới AI lúc này, nhưng bạn vẫn có thể mở tab Lịch Sử để tra cứu 20 lần quét trước đó."
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64Data: processed.base64Data,
          mimeType: processed.mimeType,
          profiles: targetProfiles,
          apiKey: settings.apiKey,
          model: settings.model,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        if (data?.missingKey) {
          setIsApiModalOpen(true);
        }
        throw new Error(data?.error || "Không thể phân tích ảnh lúc này.");
      }

      const analysis = data as ScanAnalysisResponse;
      setCurrentResult({
        analysis,
        thumbnailUrl: processed.thumbnailDataUrl,
      });
      recordToHistory(analysis, processed.thumbnailDataUrl, label, isFamily);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi kết nối tới Gemini AI."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSimulateBlurryAlert = () => {
    setErrorBanner(null);
    setCurrentResult({
      analysis: {
        is_readable: false,
        unreadable_reason:
          "Ảnh bao bì bị rung nhòe và nghiêng góc lớn khiến dòng chữ Thành phần (Ingredients) không thể đọc chính xác. Vui lòng giữ thẳng camera cách vỏ hộp khoảng 12cm và chụp lại.",
        product_name: "",
        product_category: "",
        detected_ingredients: [],
        profile_results: [],
      },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-dvh flex flex-col pb-22 sm:pb-8">
      {/* Header thương hiệu SafeScan AI */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab("scan");
              setCurrentResult(null);
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/25">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black tracking-tight text-slate-900">
                  SafeScan AI
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                  3s
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden xs:block sm:block">
                Quét xung đột thành phần • Đỏ / Vàng / Xanh
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                <WifiOff className="h-3 w-3" />
                Offline
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsPwaModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              title="Hướng dẫn thêm ứng dụng vào màn hình chính"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Cài App</span>
            </button>

            <button
              type="button"
              onClick={() => setIsApiModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                hasApiKeyConfigured
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  hasApiKeyConfigured ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <KeyRound className="h-3.5 w-3.5" />
              <span>{hasApiKeyConfigured ? "AI Sẵn sàng" : "Cài đặt API"}</span>
            </button>
          </div>
        </div>

        {/* Thanh chuyển Tab trên màn hình Desktop/Tablet */}
        <div className="hidden sm:block border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto flex max-w-3xl gap-2 px-4 py-2">
            <button
              type="button"
              onClick={() => setActiveTab("scan")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "scan"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <ScanLine className="h-4 w-4" />
              Quét Nhãn Bao Bì
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("profiles")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "profiles"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <Users className="h-4 w-4" />
              Hồ Sơ Sức Khỏe ({hydrated ? profiles.length : 0})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "history"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <History className="h-4 w-4" />
              Lịch Sử Quét ({hydrated ? history.length : 0})
            </button>
          </div>
        </div>
      </header>

      {/* Nội dung chính */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5 space-y-4">
        {errorBanner && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800 shadow-2xs">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <p className="leading-relaxed">{errorBanner}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-xs font-bold text-rose-700 hover:underline shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        {activeTab === "scan" && (
          <>
            {currentResult ? (
              <ResultDashboard
                analysis={currentResult.analysis}
                thumbnailUrl={currentResult.thumbnailUrl}
                profiles={profiles}
                onScanAnother={() => setCurrentResult(null)}
              />
            ) : (
              <ScannerPanel
                profiles={profiles}
                selectedTarget={selectedTarget}
                onSelectTarget={setSelectedTarget}
                isAnalyzing={isAnalyzing}
                hasApiKeyConfigured={hasApiKeyConfigured}
                onAnalyzeImage={handleAnalyzeImage}
                onSimulateBlurryAlert={handleSimulateBlurryAlert}
                onOpenProfilesTab={() => setActiveTab("profiles")}
              />
            )}
          </>
        )}

        {activeTab === "profiles" && (
          <ProfileManager
            profiles={profiles}
            onSaveProfiles={handleUpdateProfiles}
            onResetDefaults={handleResetProfiles}
          />
        )}

        {activeTab === "history" && (
          <HistoryPanel
            history={history}
            isOffline={isOffline}
            onSelectItem={(item) => {
              setCurrentResult({
                analysis: item.analysis,
                thumbnailUrl: item.thumbnail_data_url,
              });
              setActiveTab("scan");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onDeleteItem={(id) => setHistory(deleteHistoryItem(id))}
            onClearAll={() => {
              clearHistory();
              setHistory([]);
            }}
            onGoToScan={() => {
              setCurrentResult(null);
              setActiveTab("scan");
            }}
          />
        )}
      </main>

      {/* Chân trang kèm Dòng miễn trừ trách nhiệm y tế chuẩn Phase 5 */}
      <footer className="mx-auto w-full max-w-3xl px-4 py-4 text-center">
        <p className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500">
          ⚕️ <strong>Miễn trừ trách nhiệm y tế:</strong> Kết quả do AI phân tích nhãn mang tính tham khảo nhanh, không thay thế chẩn đoán từ bác sĩ. Dữ liệu hồ sơ cá nhân được lưu cục bộ 100% trên thiết bị của bạn.
        </p>
      </footer>

      {/* Thanh điều hướng dưới cùng tối ưu thao tác 1 tay trên điện thoại (Mobile Bottom Bar) */}
      <nav className="sm:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md safe-bottom">
        <div className="grid grid-cols-3 px-2 pt-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("scan")}
            className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition ${
              activeTab === "scan" ? "text-emerald-600" : "text-slate-500"
            }`}
          >
            <ScanLine className="h-5 w-5" />
            <span>Quét Nhãn</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("profiles")}
            className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition ${
              activeTab === "profiles" ? "text-emerald-600" : "text-slate-500"
            }`}
          >
            <Users className="h-5 w-5" />
            <span>Hồ Sơ ({hydrated ? profiles.length : 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition ${
              activeTab === "history" ? "text-emerald-600" : "text-slate-500"
            }`}
          >
            <History className="h-5 w-5" />
            <span>Lịch Sử ({hydrated ? history.length : 0})</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <ApiKeyModal
        isOpen={isApiModalOpen}
        settings={settings}
        hasServerKey={hasServerKey}
        onClose={() => setIsApiModalOpen(false)}
        onSave={handleSaveSettings}
      />

      <PwaInstallModal
        isOpen={isPwaModalOpen}
        canPromptNativeInstall={Boolean(deferredInstallPrompt)}
        onTriggerNativeInstall={handleTriggerNativeInstall}
        onClose={() => setIsPwaModalOpen(false)}
      />
    </div>
  );
}
