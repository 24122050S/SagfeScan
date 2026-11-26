"use client";

import React, { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Info,
  ListChecks,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "@/types/safescan";

interface ResultDashboardProps {
  analysis: ScanAnalysisResponse;
  thumbnailUrl?: string;
  profiles: UserProfile[];
  onScanAnother: () => void;
}

const STATUS_CONFIG: Record<
  ScanStatus,
  {
    badgeLabel: string;
    heroTitle: string;
    heroBg: string;
    heroBorder: string;
    pillBg: string;
    pillText: string;
    dotColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  RED: {
    badgeLabel: "ĐỎ • NGUY HIỂM / XUNG ĐỘT",
    heroTitle: "Không Nên Dùng — Phát Hiện Xung Đột!",
    heroBg: "bg-gradient-to-br from-rose-600 via-red-600 to-rose-700 text-white",
    heroBorder: "border-rose-700",
    pillBg: "bg-rose-100 border-rose-200",
    pillText: "text-rose-800",
    dotColor: "bg-rose-500",
    icon: AlertOctagon,
  },
  YELLOW: {
    badgeLabel: "VÀNG • THẬN TRỌNG",
    heroTitle: "Cần Thận Trọng Khi Sử Dụng",
    heroBg:
      "bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white",
    heroBorder: "border-amber-600",
    pillBg: "bg-amber-100 border-amber-200",
    pillText: "text-amber-900",
    dotColor: "bg-amber-500",
    icon: AlertTriangle,
  },
  GREEN: {
    badgeLabel: "XANH • AN TOÀN",
    heroTitle: "An Toàn — Tương Thích Với Hồ Sơ",
    heroBg:
      "bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white",
    heroBorder: "border-emerald-700",
    pillBg: "bg-emerald-100 border-emerald-200",
    pillText: "text-emerald-900",
    dotColor: "bg-emerald-500",
    icon: CheckCircle2,
  },
};

export default function ResultDashboard({
  analysis,
  thumbnailUrl,
  profiles,
  onScanAnother,
}: ResultDashboardProps) {
  const results = analysis.profile_results || [];
  const [activeProfileId, setActiveProfileId] = useState<string>(
    results[0]?.profile_id || ""
  );

  useEffect(() => {
    if (results.length > 0) {
      // Nếu ở chế độ gia đình, ưu tiên mở sẵn tab có cảnh báo ĐỎ hoặc VÀNG đầu tiên để người dùng chú ý ngay
      const urgent =
        results.find((r) => r.status === "RED") ||
        results.find((r) => r.status === "YELLOW") ||
        results[0];
      setActiveProfileId(urgent.profile_id);
    }
  }, [analysis, results]);

  const getAvatar = (profileId: string) => {
    return profiles.find((p) => p.id === profileId)?.avatar || "🧑";
  };

  // Trường hợp Step 4.1: Ảnh bị mờ / nghiêng không đọc được chữ
  if (!analysis.is_readable) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <span className="inline-block rounded-full bg-amber-200/80 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-900">
              Cần chụp lại nhãn rõ hơn
            </span>
            <h2 className="text-xl font-extrabold text-slate-900">
              AI Chưa Đọc Rõ Chữ Trên Bao Bì
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.unreadable_reason ||
                "Ảnh chụp hiện hơi mờ, bị nghiêng hoặc không thấy rõ mục Bảng thành phần (Ingredients). Vui lòng giữ chắc tay ở khoảng cách 10–15cm dưới ánh sáng đủ và chụp lại."}
            </p>
          </div>

          <div className="rounded-2xl bg-white/80 border border-amber-200 p-4 text-left text-xs text-slate-700 max-w-md mx-auto space-y-1.5">
            <p className="font-bold text-slate-900">Mẹo chụp nhanh trong 2 giây:</p>
            <p>• Xoay mặt sau sản phẩm có chữ &ldquo;Thành phần&rdquo; hoặc &ldquo;Ingredients&rdquo;.</p>
            <p>• Chạm nhẹ lên màn hình điện thoại để lấy nét chữ nhỏ trước khi bấm chụp.</p>
            <p>• Tránh ánh đèn chiếu thẳng gây lóa bóng trên vỏ nilon/nhựa.</p>
          </div>

          <button
            type="button"
            onClick={onScanAnother}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-md hover:bg-emerald-700 transition"
          >
            <Camera className="h-4 w-4" />
            Chụp Lại Ảnh Khác Ngay
          </button>
        </div>
      </div>
    );
  }

  const isMultiProfile = results.length > 1;
  const currentResult: ProfileScanResult | undefined =
    results.find((r) => r.profile_id === activeProfileId) || results[0];

  if (!currentResult) return null;

  const cfg = STATUS_CONFIG[currentResult.status] || STATUS_CONFIG.YELLOW;
  const StatusIcon = cfg.icon;

  return (
    <div className="space-y-4">
      {/* Thanh điều hướng trên cùng */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onScanAnother}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Quét sản phẩm khác
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          {analysis.duration_ms !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2.5 py-1 font-medium">
              <Clock className="h-3.5 w-3.5 text-emerald-600" />
              {(analysis.duration_ms / 1000).toFixed(1)}s
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
            {analysis.mode === "demo"
              ? "Mô phỏng Nhãn Mẫu"
              : `Gemini AI (${analysis.model_used || "Flash"})`}
          </span>
        </div>
      </div>

      {/* Thông tin sản phẩm nhận diện */}
      <div className="flex items-center gap-3.5 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
        {thumbnailUrl && (
          <img
            src={thumbnailUrl}
            alt={analysis.product_name}
            className="h-16 w-16 rounded-2xl object-cover border border-slate-200 shrink-0"
          />
        )}
        <div className="min-w-0 flex-1">
          <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {analysis.product_category || "Sản phẩm tiêu dùng"}
          </span>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate mt-0.5">
            {analysis.product_name || "Sản phẩm vừa quét"}
          </h2>
        </div>
      </div>

      {/* Chế độ Multi-Profile ("Mua hộ cả nhà" - Step 3.2): Hiển thị bảng tổng hợp 3 dòng cùng lúc */}
      {isMultiProfile && (
        <div className="rounded-3xl border border-indigo-200 bg-indigo-50/50 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Kết Quả Quét Cả Nhà ({results.length} thành viên)
              </h3>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Chạm từng người để xem chi tiết
            </span>
          </div>

          <div className="grid gap-2">
            {results.map((r) => {
              const itemCfg = STATUS_CONFIG[r.status];
              const isSelected = r.profile_id === currentResult.profile_id;
              return (
                <button
                  key={r.profile_id}
                  type="button"
                  onClick={() => setActiveProfileId(r.profile_id)}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition ${
                    isSelected
                      ? "border-indigo-600 bg-white ring-2 ring-indigo-500/20 shadow-xs"
                      : "border-slate-200 bg-white/80 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">
                      {getAvatar(r.profile_id)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {r.profile_name}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {r.main_reason}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${itemCfg.pillBg} ${itemCfg.pillText}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${itemCfg.dotColor}`}
                    />
                    {r.status === "RED"
                      ? "ĐỎ • Tránh dùng"
                      : r.status === "YELLOW"
                      ? "VÀNG • Lưu ý"
                      : "XANH • An toàn"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Khối Trạng Thái Lớn 3 Giây (Hero Status - Step 3.1) */}
      <div
        className={`rounded-3xl border p-6 shadow-md ${cfg.heroBg} ${cfg.heroBorder} space-y-4`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-xs font-extrabold tracking-wide uppercase">
              {getAvatar(currentResult.profile_id)} {currentResult.profile_name} •{" "}
              {cfg.badgeLabel}
            </span>
            <h3 className="text-2xl sm:text-3xl font-black leading-tight">
              {cfg.heroTitle}
            </h3>
          </div>
          <div className="rounded-2xl bg-white/20 p-3 backdrop-blur-xs shrink-0">
            <StatusIcon className="h-9 w-9 text-white" />
          </div>
        </div>

        <p className="text-sm sm:text-base font-medium text-white/95 leading-relaxed">
          {currentResult.main_reason}
        </p>

        <div className="rounded-2xl bg-black/20 px-4 py-3 text-xs sm:text-sm text-white/95">
          <span className="font-bold">💡 Khuyến nghị nhanh: </span>
          {currentResult.advice}
        </div>
      </div>

      {/* Khối Chi Tiết Bóc Tách Thành Phần (Ingredient Breakdown - Step 3.1) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
            {currentResult.matched_substances.length > 0 ? (
              <>
                <ShieldAlert className="h-5 w-5 text-rose-600" />
                Chi Tiết Chất Gây Xung Đột ({currentResult.matched_substances.length})
              </>
            ) : (
              <>
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Kiểm Tra Tương Thích Thành Phần
              </>
            )}
          </h4>
        </div>

        {currentResult.matched_substances.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
            Không phát hiện chất gây dị ứng, chất cấm thai kỳ hay hoạt chất xung đột nào với hồ sơ{" "}
            <strong>{currentResult.profile_name}</strong>.
          </div>
        ) : (
          <div className="space-y-2.5">
            {currentResult.matched_substances.map((sub, idx) => {
              const isRed = sub.severity === "RED";
              return (
                <div
                  key={`${sub.name}-${idx}`}
                  className={`rounded-2xl border p-4 ${
                    isRed
                      ? "border-rose-200 bg-rose-50/70"
                      : "border-amber-200 bg-amber-50/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-sm font-extrabold ${
                        isRed ? "text-rose-900" : "text-amber-950"
                      }`}
                    >
                      {sub.name}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isRed
                          ? "bg-rose-600 text-white"
                          : "bg-amber-500 text-white"
                      }`}
                    >
                      {isRed ? "Cảnh báo ĐỎ" : "Lưu ý VÀNG"}
                    </span>
                  </div>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isRed ? "text-rose-800" : "text-amber-900"
                    }`}
                  >
                    → {sub.reason}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Danh sách toàn bộ thành phần đọc được trên nhãn */}
        {analysis.detected_ingredients?.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <ListChecks className="h-3.5 w-3.5" />
              Bảng thành phần AI đọc được từ bao bì:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.detected_ingredients.map((ing, idx) => {
                const isFlagged = currentResult.matched_substances.some(
                  (m) =>
                    m.name.toLowerCase().includes(ing.toLowerCase()) ||
                    ing.toLowerCase().includes(m.name.split(" ")[0].toLowerCase())
                );
                return (
                  <span
                    key={`${ing}-${idx}`}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      isFlagged
                        ? "bg-rose-100 text-rose-900 border border-rose-300 font-semibold"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {ing}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Miễn trừ trách nhiệm y tế (Phase 5) */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-3.5 text-xs text-slate-600">
        <Info className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
        <p>
          <strong>Miễn trừ trách nhiệm y tế:</strong> Kết quả do AI phân tích nhãn mang tính tham khảo nhanh, không thay thế chẩn đoán hay chỉ định từ bác sĩ chuyên khoa. Luôn kiểm tra trực tiếp bao bì gốc trước khi sử dụng nếu có tiền sử sốc phản vệ.
        </p>
      </div>

      <button
        type="button"
        onClick={onScanAnother}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition"
      >
        <Camera className="h-4 w-4" />
        Quét Tiếp Sản Phẩm Khác
      </button>
    </div>
  );
}
