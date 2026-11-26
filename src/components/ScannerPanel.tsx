"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  EyeOff,
  FlaskConical,
  ImagePlus,
  RefreshCw,
  ScanLine,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";
import { UserProfile } from "@/types/safescan";
import { DEMO_SAMPLES, DemoProductSample } from "@/lib/presets";
import {
  processCapturedImage,
  ProcessedImageResult,
  renderDemoSampleLabelDataUrl,
} from "@/lib/image-utils";

export type TargetSelection = "ALL_FAMILY" | string;

interface ScannerPanelProps {
  profiles: UserProfile[];
  selectedTarget: TargetSelection;
  onSelectTarget: (target: TargetSelection) => void;
  isAnalyzing: boolean;
  hasApiKeyConfigured: boolean;
  onAnalyzeImage: (
    processed: ProcessedImageResult,
    demoSample?: DemoProductSample
  ) => void;
  onSimulateBlurryAlert: () => void;
  onOpenProfilesTab: () => void;
}

export default function ScannerPanel({
  profiles,
  selectedTarget,
  onSelectTarget,
  isAnalyzing,
  hasApiKeyConfigured,
  onAnalyzeImage,
  onSimulateBlurryAlert,
  onOpenProfilesTab,
}: ScannerPanelProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [preview, setPreview] = useState<ProcessedImageResult | null>(null);
  const [activeDemoSample, setActiveDemoSample] =
    useState<DemoProductSample | null>(null);
  const [isWebcamOpen, setIsWebcamOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [elapsedTenths, setElapsedTenths] = useState(0);

  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedTenths(0);
      return;
    }
    const timer = setInterval(() => {
      setElapsedTenths((t) => t + 1);
    }, 100);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsWebcamOpen(false);
  };

  const openLiveWebcam = async () => {
    setLocalError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      // Fallback mở camera mặc định của điện thoại
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setIsWebcamOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      // Nếu trình duyệt chặn hoặc không có webcam, chuyển sang file input camera
      cameraInputRef.current?.click();
    }
  };

  const captureFromWebcam = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopWebcam();
    try {
      const processed = await processCapturedImage(dataUrl);
      setActiveDemoSample(null);
      setPreview(processed);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Không thể xử lý ảnh vừa chụp."
      );
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalError(null);
    try {
      const processed = await processCapturedImage(file);
      setActiveDemoSample(null);
      setPreview(processed);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Không thể đọc tệp hình ảnh."
      );
    }
  };

  const handleSelectDemoSample = async (sample: DemoProductSample) => {
    setLocalError(null);
    const labelUrl = renderDemoSampleLabelDataUrl(sample);
    const processed = await processCapturedImage(labelUrl);
    setActiveDemoSample(sample);
    setPreview(processed);
  };

  const handleTriggerAnalyze = () => {
    if (!preview) return;
    onAnalyzeImage(preview, activeDemoSample || undefined);
  };

  const clearPreview = () => {
    if (isAnalyzing) return;
    setPreview(null);
    setActiveDemoSample(null);
    setLocalError(null);
  };

  return (
    <div className="space-y-4">
      {/* Bước 1: Chọn nhanh "Quét cho ai?" */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Bước 1 • Quét cho ai?
            </p>
            <h2 className="text-base font-bold text-slate-900">
              Chọn hồ sơ cần kiểm tra thành phần
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenProfilesTab}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
          >
            Sửa hồ sơ ({profiles.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {profiles.map((p) => {
            const active = selectedTarget === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => onSelectTarget(p.id)}
                className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-white"
                }`}
              >
                <span>{p.avatar || "🧑"}</span>
                <span className="truncate max-w-[180px]">{p.name}</span>
              </button>
            );
          })}

          {profiles.length > 1 && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => onSelectTarget("ALL_FAMILY")}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-sm font-semibold transition ${
                selectedTarget === "ALL_FAMILY"
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                  : "border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Cả nhà ({profiles.length} người)</span>
            </button>
          )}
        </div>
      </div>

      {/* Bước 2: Khu vực Camera / Preview Ảnh */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Bước 2 • Chụp bảng thành phần
            </p>
            <h2 className="text-base font-bold text-slate-900">
              Hướng camera vào mục &ldquo;Thành phần / Ingredients&rdquo;
            </h2>
          </div>
          {preview && !isAnalyzing && (
            <button
              type="button"
              onClick={clearPreview}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Ảnh khác
            </button>
          )}
        </div>

        {/* Hidden Inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {localError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {localError}
          </div>
        )}

        {/* Chế độ Live Camera (WebRTC) */}
        {isWebcamOpen && (
          <div className="relative overflow-hidden rounded-2xl bg-slate-950 aspect-[4/3]">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-emerald-400/80" />
            <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3 px-4">
              <button
                type="button"
                onClick={stopWebcam}
                className="rounded-full bg-slate-900/80 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs hover:bg-slate-800"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={captureFromWebcam}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-emerald-600"
              >
                <Camera className="h-4 w-4" />
                Chụp nhãn ngay
              </button>
            </div>
          </div>
        )}

        {/* Chưa chọn ảnh */}
        {!isWebcamOpen && !preview && (
          <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-gradient-to-b from-emerald-50/50 to-slate-50/60 p-6 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
              <ScanLine className="h-8 w-8" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <p className="text-sm font-semibold text-slate-800">
                Chụp vỏ hộp sữa, bánh kẹo, kem dưỡng hoặc serum
              </p>
              <p className="text-xs text-slate-500">
                Ảnh được nén tối ưu ngay trên máy để AI trả kết quả Đỏ / Vàng / Xanh trong ~3 giây.
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3 max-w-lg mx-auto pt-1">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition"
              >
                <Camera className="h-4 w-4" />
                Chụp Camera
              </button>

              <button
                type="button"
                onClick={openLiveWebcam}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 py-3.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 transition"
              >
                <Video className="h-4 w-4" />
                Mở Kính Ngắm
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <ImagePlus className="h-4 w-4" />
                Chọn Thư Viện
              </button>
            </div>
          </div>
        )}

        {/* Xem trước ảnh (Preview) + Hiệu ứng tia quét Scanner */}
        {!isWebcamOpen && preview && (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
              <img
                src={preview.optimizedDataUrl}
                alt="Ảnh nhãn bao bì xem trước"
                className={`mx-auto max-h-[340px] w-full object-contain transition duration-300 ${
                  isAnalyzing ? "opacity-80 scale-[1.01]" : "opacity-100"
                }`}
              />

              {/* 4 góc khung ngắm Scanner */}
              <div className="pointer-events-none absolute inset-4">
                <div className="absolute top-0 left-0 h-6 w-6 border-t-3 border-l-3 border-emerald-400 rounded-tl-lg" />
                <div className="absolute top-0 right-0 h-6 w-6 border-t-3 border-r-3 border-emerald-400 rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 h-6 w-6 border-b-3 border-l-3 border-emerald-400 rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 h-6 w-6 border-b-3 border-r-3 border-emerald-400 rounded-br-lg" />
              </div>

              {/* Tia sáng quét Laser (Step 4.1) */}
              {isAnalyzing && (
                <>
                  <div className="scanner-beam pointer-events-none absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_24px_6px_rgba(52,211,153,0.85)]" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/45 backdrop-blur-[1px] text-white p-4">
                    <div className="flex items-center gap-2.5 rounded-full bg-slate-900/90 border border-emerald-400/40 px-4 py-2 shadow-lg">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                      <span className="text-xs sm:text-sm font-semibold">
                        AI đang bóc tách thành phần... {(elapsedTenths / 10).toFixed(1)}s
                      </span>
                    </div>
                  </div>
                </>
              )}

              {!isAnalyzing && (
                <button
                  type="button"
                  onClick={clearPreview}
                  className="absolute top-3 right-3 rounded-full bg-slate-900/75 p-2 text-white hover:bg-slate-900 transition"
                  aria-label="Xóa ảnh xem trước"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Cảnh báo sớm nếu ảnh có dấu hiệu mờ/rung tay */}
            {preview.quality.isLikelyBlurry && !isAnalyzing && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Ảnh có dấu hiệu hơi mờ hoặc độ phân giải thấp
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    Để tránh đọc sót chữ INCI nhỏ trên vỏ hộp, bạn nên chụp lại gần và đủ sáng hơn — hoặc vẫn có thể bấm gửi để AI thử nhận diện.
                  </p>
                </div>
              </div>
            )}

            {/* Nút Gửi AI Phân Tích */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleTriggerAnalyze}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-base font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-60 transition"
              >
                <Sparkles className="h-5 w-5" />
                {isAnalyzing
                  ? "Đang phân tích xung đột..."
                  : activeDemoSample && !hasApiKeyConfigured
                  ? "Phân Tích Nhãn Mẫu Ngay (Chế độ Demo)"
                  : "Gửi AI Phân Tích Ngay"}
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition"
              >
                <Camera className="h-4 w-4" />
                Chụp lại
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bộ Nhãn Mẫu Thử Nhanh (Cho phép test ngay Đỏ / Vàng / Xanh / Ảnh mờ trong 1 chạm) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Thử nhanh bằng Nhãn Bao Bì Mẫu
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            {hasApiKeyConfigured
              ? "Đã kết nối Gemini API thật"
              : "Chạy mượt ngay cả khi chưa nhập API Key"}
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {DEMO_SAMPLES.map((sample) => {
            const isSelected = activeDemoSample?.id === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleSelectDemoSample(sample)}
                className={`text-left rounded-2xl border p-3 transition ${
                  isSelected
                    ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                    : "border-slate-200 bg-slate-50/60 hover:border-emerald-300 hover:bg-white"
                }`}
              >
                <span
                  className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white mb-1.5"
                  style={{ backgroundColor: sample.accentColor }}
                >
                  {sample.badge}
                </span>
                <p className="text-xs font-bold text-slate-900 line-clamp-1">
                  {sample.title}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                  {sample.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onSimulateBlurryAlert}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-amber-700 transition"
          >
            <EyeOff className="h-3.5 w-3.5" />
            Mô phỏng tình huống ảnh mờ / nghiêng không đọc được chữ
          </button>
        </div>
      </div>
    </div>
  );
}
