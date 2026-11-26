import {
  AppSettings,
  ScanHistoryItem,
  UserProfile,
  UserProfilesPayload,
} from "@/types/safescan";
import { DEFAULT_PROFILES } from "@/lib/presets";

const PROFILES_KEY = "safescan_profiles_v1";
const HISTORY_KEY = "safescan_history_v1";
const SETTINGS_KEY = "safescan_settings_v1";
export const MAX_HISTORY_ITEMS = 20;

export function loadProfiles(): UserProfile[] {
  if (typeof window === "undefined") return DEFAULT_PROFILES;
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) {
      saveProfiles(DEFAULT_PROFILES);
      return DEFAULT_PROFILES;
    }
    const parsed = JSON.parse(raw) as UserProfilesPayload | UserProfile[];
    if (Array.isArray(parsed)) {
      return parsed.length > 0 ? parsed : DEFAULT_PROFILES;
    }
    if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
      return parsed.profiles;
    }
    return DEFAULT_PROFILES;
  } catch {
    return DEFAULT_PROFILES;
  }
}

export function saveProfiles(profiles: UserProfile[]): void {
  if (typeof window === "undefined") return;
  const payload: UserProfilesPayload = { profiles };
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error("Không thể lưu hồ sơ vào localStorage:", err);
  }
}

export function resetDefaultProfiles(): UserProfile[] {
  saveProfiles(DEFAULT_PROFILES);
  return DEFAULT_PROFILES;
}

export function loadHistory(): ScanHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScanHistoryItem[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
  } catch {
    return [];
  }
}

export function addHistoryItem(item: ScanHistoryItem): ScanHistoryItem[] {
  if (typeof window === "undefined") return [];
  const existing = loadHistory();
  const updated = [item, ...existing.filter((x) => x.id !== item.id)].slice(
    0,
    MAX_HISTORY_ITEMS
  );

  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    // Nếu vượt hạn mức bộ nhớ localStorage, giảm bớt ảnh thumbnail ở các bản ghi cũ
    const trimmed = updated.map((entry, idx) =>
      idx > 8 ? { ...entry, thumbnail_data_url: undefined } : entry
    );
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return existing;
    }
  }
}

export function clearHistory(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(HISTORY_KEY);
}

export function deleteHistoryItem(id: string): ScanHistoryItem[] {
  if (typeof window === "undefined") return [];
  const next = loadHistory().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") {
    return { apiKey: "", model: "gemini-flash-latest" };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { apiKey: "", model: "gemini-flash-latest" };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      apiKey: parsed.apiKey?.trim() || "",
      model: parsed.model?.trim() || "gemini-flash-latest",
    };
  } catch {
    return { apiKey: "", model: "gemini-flash-latest" };
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        apiKey: settings.apiKey.trim(),
        model: settings.model.trim() || "gemini-flash-latest",
      })
    );
  } catch (err) {
    console.error("Không thể lưu cài đặt:", err);
  }
}
