"use client";

import React, { useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  KeyRound,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { AppSettings } from "@/types/safescan";

interface ApiKeyModalProps {
  isOpen: boolean;
  settings: AppSettings;
  hasServerKey: boolean;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

export function ApiKeyModal({
  isOpen,
  settings,
  hasServerKey,
  onClose,
  onSave,
}: ApiKeyModalProps) {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model || "gemini-flash-latest");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      apiKey: apiKey.trim(),
      model: model.trim() || "gemini-flash-latest",
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Cấu Hình Gemini Vision API
              </h3>
              <p className="text-xs text-slate-500">
                Lưu riêng tư ngay trên trình duyệt thiết bị của bạn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {hasServerKey && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            Máy chủ hiện đã có sẵn khóa <code>GEMINI_API_KEY</code>. Bạn có thể dùng luôn hoặc nhập khóa cá nhân bên dưới để ghi đè.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Google AI Studio API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              Lấy API Key miễn phí tại Google AI Studio
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mô hình AI (Model)
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="gemini-flash-latest">
                gemini-flash-latest (Khuyên dùng — Nhanh & Tự động bản mới nhất)
              </option>
              <option value="gemini-3-flash-preview">
                gemini-3-flash-preview
              </option>
              <option value="gemini-2.5-flash">gemini-2.5-flash</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Đóng
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
            >
              <Check className="h-4 w-4" />
              Lưu cài đặt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PwaInstallModalProps {
  isOpen: boolean;
  canPromptNativeInstall: boolean;
  onTriggerNativeInstall: () => void;
  onClose: () => void;
}

export function PwaInstallModal({
  isOpen,
  canPromptNativeInstall,
  onTriggerNativeInstall,
  onClose,
}: PwaInstallModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-white">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Cài SafeScan AI Lên Màn Hình Chính
              </h3>
              <p className="text-xs text-slate-500">
                Mở nhanh 1 chạm như ứng dụng bản địa, xem lịch sử cả khi Offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {canPromptNativeInstall && (
          <button
            type="button"
            onClick={onTriggerNativeInstall}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-md hover:bg-emerald-700 transition"
          >
            <Download className="h-4 w-4" />
            Cài Đặt Ứng Dụng Ngay (1 Chạm)
          </button>
        )}

        <div className="space-y-3 text-xs text-slate-700">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <span>🍎</span> Trên iPhone / iPad (Trình duyệt Safari):
            </p>
            <p>
              1. Nhấn vào nút{" "}
              <strong className="inline-flex items-center gap-0.5 text-slate-900">
                Chia sẻ <Share className="h-3 w-3 inline" />
              </strong>{" "}
              ở thanh công cụ dưới cùng của Safari.
            </p>
            <p>
              2. Cuộn xuống và chọn{" "}
              <strong>&ldquo;Thêm vào MH chính&rdquo; (Add to Home Screen)</strong>.
            </p>
            <p>
              3. Nhấn <strong>Thêm (Add)</strong> ở góc trên bên phải để hoàn tất.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <span>🤖</span> Trên Điện Thoại Android (Trình duyệt Chrome):
            </p>
            <p>
              1. Nhấn vào biểu tượng <strong>⋮ (3 dấu chấm)</strong> ở góc trên bên phải Chrome.
            </p>
            <p>
              2. Chọn <strong>&ldquo;Cài đặt ứng dụng&rdquo; (Install app)</strong> hoặc{" "}
              <strong>&ldquo;Thêm vào màn hình chính&rdquo;</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition"
        >
          Đã hiểu
        </button>
      </div>
    </div>
  );
}
