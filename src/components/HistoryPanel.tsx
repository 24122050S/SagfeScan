"use client";

import React from "react";
import {
  ChevronRight,
  Clock,
  History,
  Trash2,
  Users,
  WifiOff,
} from "lucide-react";
import { ScanHistoryItem, ScanStatus } from "@/types/safescan";
import { MAX_HISTORY_ITEMS } from "@/lib/storage";

interface HistoryPanelProps {
  history: ScanHistoryItem[];
  isOffline: boolean;
  onSelectItem: (item: ScanHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onGoToScan: () => void;
}

const BADGE_STYLE: Record<ScanStatus, { label: string; className: string }> = {
  RED: {
    label: "ĐỎ • Xung đột",
    className: "bg-rose-100 text-rose-800 border-rose-200",
  },
  YELLOW: {
    label: "VÀNG • Thận trọng",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  GREEN: {
    label: "XANH • An toàn",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
};

export default function HistoryPanel({
  history,
  isOffline,
  onSelectItem,
  onDeleteItem,
  onClearAll,
  onGoToScan,
}: HistoryPanelProps) {
  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <History className="h-5 w-5 text-emerald-600" />
            Lịch Sử {MAX_HISTORY_ITEMS} Lần Quét Gần Nhất
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tự động lưu trên thiết bị để bạn xem lại mọi lúc, kể cả trong siêu thị mất sóng mạng.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa tất cả
          </button>
        )}
      </div>

      {isOffline && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Bạn đang Offline — toàn bộ lịch sử quét bên dưới vẫn mở xem chi tiết bình thường không cần Internet.
          </span>
        </div>
      )}

      {history.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Clock className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            Chưa có lịch sử quét nào
          </h3>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Các sản phẩm bạn chụp hoặc thử nghiệm sẽ tự động lưu tại đây (tối đa {MAX_HISTORY_ITEMS} sản phẩm gần nhất).
          </p>
          <button
            type="button"
            onClick={onGoToScan}
            className="mt-2 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
          >
            Quét sản phẩm đầu tiên
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {history.map((item) => {
            const badge = BADGE_STYLE[item.overall_status] || BADGE_STYLE.GREEN;
            return (
              <div
                key={item.id}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-emerald-300 transition"
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="flex flex-1 items-center gap-3.5 text-left min-w-0"
                >
                  {item.thumbnail_data_url ? (
                    <img
                      src={item.thumbnail_data_url}
                      alt={item.analysis.product_name}
                      className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-slate-400 shrink-0">
                      <History className="h-6 w-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        {item.is_family_mode && <Users className="h-3 w-3" />}
                        {item.target_label}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-slate-900 truncate">
                      {item.analysis.product_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDate(item.timestamp)}
                    </p>
                  </div>

                  <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition shrink-0"
                  title="Xóa bản ghi này"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
