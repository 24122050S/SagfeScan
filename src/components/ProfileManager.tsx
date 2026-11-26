"use client";

import React, { useState } from "react";
import {
  Check,
  Edit3,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { UserProfile } from "@/types/safescan";
import {
  ACTIVE_INGREDIENT_CHIPS,
  ALLERGY_CHIPS,
  AVATAR_OPTIONS,
  CONDITION_CHIPS,
} from "@/lib/presets";

interface ProfileManagerProps {
  profiles: UserProfile[];
  onSaveProfiles: (next: UserProfile[]) => void;
  onResetDefaults: () => void;
}

interface ChipSelectorSectionProps {
  title: string;
  subtitle: string;
  badgeColor: string;
  suggestions: string[];
  selected: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}

function ChipSelectorSection({
  title,
  subtitle,
  badgeColor,
  suggestions,
  selected,
  placeholder,
  onChange,
}: ChipSelectorSectionProps) {
  const [customInput, setCustomInput] = useState("");

  const toggleItem = (item: string) => {
    if (selected.includes(item)) {
      onChange(selected.filter((x) => x !== item));
    } else {
      onChange([...selected, item]);
    }
  };

  const addCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (!selected.includes(trimmed)) {
      onChange([...selected, trimmed]);
    }
    setCustomInput("");
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div>
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      {/* Đã chọn */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((item) => (
            <span
              key={item}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${badgeColor}`}
            >
              {item}
              <button
                type="button"
                onClick={() => toggleItem(item)}
                className="rounded-full p-0.5 hover:bg-black/10 transition"
                aria-label={`Xóa ${item}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Ô nhập tự do */}
      <div className="flex gap-2">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
        />
        <button
          type="button"
          onClick={addCustom}
          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm
        </button>
      </div>

      {/* Chips chọn nhanh */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
          Chọn nhanh:
        </p>
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((chip) => {
            const active = selected.includes(chip);
            return (
              <button
                key={chip}
                type="button"
                onClick={() => toggleItem(chip)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
                }`}
              >
                {active && <Check className="h-3 w-3" />}
                {chip}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function ProfileManager({
  profiles,
  onSaveProfiles,
  onResetDefaults,
}: ProfileManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState<UserProfile>({
    id: "",
    name: "",
    avatar: "👩",
    conditions: [],
    active_ingredients: [],
    allergies: [],
  });
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [showJsonModal, setShowJsonModal] = useState(false);

  const showToast = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 2600);
  };

  const startCreate = () => {
    setEditingId(null);
    setIsCreating(true);
    setDraft({
      id: `p_${Date.now()}`,
      name: "",
      avatar: "👩",
      conditions: [],
      active_ingredients: [],
      allergies: [],
    });
  };

  const startEdit = (profile: UserProfile) => {
    setIsCreating(false);
    setEditingId(profile.id);
    setDraft({
      ...profile,
      avatar: profile.avatar || "🧑",
      conditions: [...profile.conditions],
      active_ingredients: [...profile.active_ingredients],
      allergies: [...profile.allergies],
    });
  };

  const cancelForm = () => {
    setIsCreating(false);
    setEditingId(null);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draft.name.trim();
    if (!cleanName) return;

    const cleanProfile: UserProfile = {
      ...draft,
      name: cleanName,
    };

    if (isCreating) {
      onSaveProfiles([...profiles, cleanProfile]);
      showToast(`Đã tạo và lưu hồ sơ "${cleanName}" vào máy.`);
    } else if (editingId) {
      onSaveProfiles(
        profiles.map((p) => (p.id === editingId ? cleanProfile : p))
      );
      showToast(`Đã cập nhật hồ sơ "${cleanName}".`);
    }

    setIsCreating(false);
    setEditingId(null);
  };

  const handleDelete = (profile: UserProfile) => {
    if (profiles.length <= 1) {
      showToast("Cần giữ lại ít nhất 1 hồ sơ để quét sản phẩm.");
      return;
    }
    onSaveProfiles(profiles.filter((p) => p.id !== profile.id));
    showToast(`Đã xóa hồ sơ "${profile.name}".`);
  };

  const isFormOpen = isCreating || editingId !== null;

  return (
    <div className="space-y-5">
      {/* Banner thông báo lưu */}
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-xs">
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Header quản lý hồ sơ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Hồ Sơ Sức Khỏe Cá Nhân & Gia Đình
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cài đặt 1 lần duy nhất — dữ liệu chỉ lưu riêng tư trên trình duyệt máy bạn (`localStorage`).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowJsonModal((v) => !v)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition"
          >
            {showJsonModal ? "Ẩn JSON" : "Xem JSON"}
          </button>
          <button
            type="button"
            onClick={() => {
              onResetDefaults();
              showToast("Đã khôi phục bộ hồ sơ mẫu mặc định.");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition"
            title="Khôi phục hồ sơ mẫu"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Mẫu gốc
          </button>
          {!isFormOpen && (
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
            >
              <UserPlus className="h-4 w-4" />
              Thêm hồ sơ
            </button>
          )}
        </div>
      </div>

      {/* Xem cấu trúc JSON chuẩn theo Roadmap Step 1.2 */}
      {showJsonModal && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-emerald-300 overflow-x-auto">
          <div className="flex items-center justify-between mb-2 text-slate-400">
            <span>Cấu trúc localStorage User Profile Schema:</span>
            <span className="text-[11px]">{profiles.length} hồ sơ</span>
          </div>
          <pre className="font-mono leading-relaxed">
            {JSON.stringify({ profiles }, null, 2)}
          </pre>
        </div>
      )}

      {/* Form Thêm / Chỉnh sửa hồ sơ */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveDraft}
          className="rounded-3xl border-2 border-emerald-500/40 bg-white p-5 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">
              {isCreating ? "Thêm Hồ Sơ Thành Viên Mới" : "Chỉnh Sửa Hồ Sơ"}
            </h3>
            <button
              type="button"
              onClick={cancelForm}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Biểu tượng
              </label>
              <div className="flex flex-wrap gap-1.5 max-w-[190px]">
                {AVATAR_OPTIONS.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setDraft({ ...draft, avatar: icon })}
                    className={`h-9 w-9 rounded-xl text-lg flex items-center justify-center border transition ${
                      draft.avatar === icon
                        ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tên hồ sơ / Người thân <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="VD: Bản thân (Thai kỳ), Bé Bi, Mẹ..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Chọn các thẻ bên dưới hoặc tự gõ thêm tình trạng riêng của thành viên này.
              </p>
            </div>
          </div>

          <ChipSelectorSection
            title="1. Tình trạng cơ địa / Thai kỳ / Bệnh lý"
            subtitle="VD: Đang mang thai, cho con bú, da nhạy cảm, bất dung nạp Lactose..."
            badgeColor="bg-amber-100 text-amber-900 border border-amber-200"
            suggestions={CONDITION_CHIPS}
            selected={draft.conditions}
            placeholder="Nhập tình trạng khác (VD: Đang mang thai tuần 20)..."
            onChange={(conditions) => setDraft({ ...draft, conditions })}
          />

          <ChipSelectorSection
            title="2. Hoạt chất Skincare / Thuốc bôi đang dùng"
            subtitle="Giúp AI phát hiện xung đột quá tải treatment (Retinol, Tretinoin, AHA/BHA...)"
            badgeColor="bg-indigo-100 text-indigo-900 border border-indigo-200"
            suggestions={ACTIVE_INGREDIENT_CHIPS}
            selected={draft.active_ingredients}
            placeholder="Nhập hoạt chất đang dùng (VD: Tretinoin 0.05% buổi tối)..."
            onChange={(active_ingredients) =>
              setDraft({ ...draft, active_ingredients })
            }
          />

          <ChipSelectorSection
            title="3. Dị ứng & Thành phần muốn tránh tuyệt đối"
            subtitle="Khi phát hiện các chất này trên nhãn, AI sẽ báo ĐỎ ngay lập tức"
            badgeColor="bg-rose-100 text-rose-900 border border-rose-200"
            suggestions={ALLERGY_CHIPS}
            selected={draft.allergies}
            placeholder="Nhập chất gây dị ứng (VD: Đạm sữa bò, Paraben, Tôm cua)..."
            onChange={(allergies) => setDraft({ ...draft, allergies })}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={cancelForm}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              <Check className="h-4 w-4" />
              Lưu hồ sơ
            </button>
          </div>
        </form>
      )}

      {/* Danh sách thẻ Hồ sơ */}
      <div className="grid gap-4 sm:grid-cols-2">
        {profiles.map((profile) => (
          <div
            key={profile.id}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs hover:border-emerald-300 transition"
          >
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-2xl border border-emerald-100">
                    {profile.avatar || "🧑"}
                  </span>
                  <div>
                    <h3 className="font-bold text-slate-900 leading-snug">
                      {profile.name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {profile.conditions.length +
                        profile.active_ingredients.length +
                        profile.allergies.length}{" "}
                      tiêu chí cảnh báo
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(profile)}
                    className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 transition"
                    title="Chỉnh sửa hồ sơ"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(profile)}
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                    title="Xóa hồ sơ"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Tình trạng */}
              {profile.conditions.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                    Tình trạng cơ địa
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.conditions.map((c) => (
                      <span
                        key={c}
                        className="rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-medium text-amber-900"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Hoạt chất */}
              {profile.active_ingredients.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1 flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-indigo-500" />
                    Hoạt chất đang dùng
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.active_ingredients.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 text-xs font-medium text-indigo-900"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Dị ứng */}
              {profile.allergies.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1 flex items-center gap-1">
                    <ShieldAlert className="h-3 w-3 text-rose-500" />
                    Dị ứng / Tránh tuyệt đối
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.allergies.map((al) => (
                      <span
                        key={al}
                        className="rounded-full bg-rose-50 border border-rose-200/80 px-2.5 py-0.5 text-xs font-medium text-rose-800"
                      >
                        {al}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
