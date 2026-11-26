import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AppSettings,
  MedicationItem,
  PaoMonthsOption,
  ReactionLogEntry,
  ScanHistoryItem,
  ScanStatus,
  ShelfItem,
  ShelfReminderSettings,
  UserProfile,
  UserProfilesPayload,
} from "../types/safescan";
import { DEFAULT_PROFILES } from "./presets";
import { DEFAULT_REMINDER_SETTINGS } from "./paoAndReminderService";
import { sanitizeNutritionFacts } from "./nutritionAndSpeechService";

const PROFILES_KEY = "@safescan_profiles_v1";
const HISTORY_KEY = "@safescan_history_v1";
const SETTINGS_KEY = "@safescan_settings_v1";
const AFFILIATE_STATS_KEY = "@safescan_affiliate_stats_v1";
const SHELF_ITEMS_KEY = "@safescan_shelf_v1";
const REACTION_LOGS_KEY = "@safescan_reactions_v1";
const SHELF_REMINDER_SETTINGS_KEY = "@safescan_shelf_reminder_v1";
const DAILY_CHECKLIST_KEY = "@safescan_daily_checklist_v1";
const MEDICATIONS_KEY = "@safescan_medications_v1";
export const MAX_HISTORY_ITEMS = 20;

export interface AffiliateClickStats {
  totalClicks: number;
  shopeeClicks: number;
  lazadaClicks: number;
  byProduct: Record<string, number>;
}

function toStringArray(raw: unknown, maxItems = 40): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item ?? "").trim())
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function sanitizeStoredProfile(
  raw: unknown,
  fallbackIndex: number
): UserProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const name = String(obj.name ?? "").trim();
  if (!name) return null;

  return {
    id: String(obj.id ?? `p_${fallbackIndex}_${Date.now()}`).trim(),
    name: name.slice(0, 80),
    avatar: String(obj.avatar ?? "🧑").trim() || "🧑",
    emergency_contact:
      typeof obj.emergency_contact === "string"
        ? obj.emergency_contact.trim().slice(0, 80)
        : undefined,
    conditions: toStringArray(obj.conditions),
    active_ingredients: toStringArray(obj.active_ingredients),
    allergies: toStringArray(obj.allergies),
  };
}

const VALID_SCAN_MODES = new Set([
  "gemini",
  "demo",
  "offline",
  "barcode",
  "catalog",
  "community_cache",
]);

function sanitizeStoredHistoryItem(raw: unknown): ScanHistoryItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const analysis = obj.analysis as Record<string, unknown> | undefined;
  if (!analysis || typeof analysis !== "object") return null;

  const statusRaw = String(obj.overall_status ?? "GREEN").toUpperCase();
  const overall_status: ScanStatus =
    statusRaw === "RED" || statusRaw === "YELLOW" || statusRaw === "GREEN"
      ? statusRaw
      : "GREEN";

  const beneficialList = Array.isArray(analysis.beneficial_ingredients)
    ? toStringArray(analysis.beneficial_ingredients, 30)
    : undefined;

  const rawMode = typeof analysis.mode === "string" ? analysis.mode : "";

  return {
    id: String(obj.id ?? `scan_${Date.now()}`),
    timestamp: String(obj.timestamp ?? new Date().toISOString()),
    target_label: String(obj.target_label ?? "Cá nhân"),
    is_family_mode: Boolean(obj.is_family_mode),
    thumbnail_uri:
      typeof obj.thumbnail_uri === "string" ? obj.thumbnail_uri : undefined,
    overall_status,
    analysis: {
      is_readable: Boolean(analysis.is_readable ?? true),
      unreadable_reason:
        typeof analysis.unreadable_reason === "string"
          ? analysis.unreadable_reason
          : undefined,
      product_name:
        String(analysis.product_name ?? "Sản phẩm đã quét").trim() ||
        "Sản phẩm đã quét",
      product_category: String(
        analysis.product_category ?? "Sản phẩm tiêu dùng"
      ),
      detected_ingredients: toStringArray(analysis.detected_ingredients, 120),
      beneficial_ingredients:
        beneficialList && beneficialList.length > 0
          ? beneficialList
          : undefined,
      nutrition_facts: sanitizeNutritionFacts(
        analysis.nutrition_facts,
        String(analysis.product_name ?? ""),
        String(analysis.product_category ?? "")
      ),
      profile_results: Array.isArray(analysis.profile_results)
        ? (analysis.profile_results as ScanHistoryItem["analysis"]["profile_results"])
        : [],
      duration_ms:
        typeof analysis.duration_ms === "number"
          ? analysis.duration_ms
          : undefined,
      mode: VALID_SCAN_MODES.has(rawMode)
        ? (rawMode as ScanHistoryItem["analysis"]["mode"])
        : undefined,
      model_used:
        typeof analysis.model_used === "string"
          ? analysis.model_used
          : undefined,
      barcode:
        typeof analysis.barcode === "string" && analysis.barcode.trim()
          ? analysis.barcode.trim()
          : undefined,
      cache_revision:
        typeof analysis.cache_revision === "number"
          ? analysis.cache_revision
          : undefined,
      stitched_frames_count:
        typeof analysis.stitched_frames_count === "number"
          ? analysis.stitched_frames_count
          : undefined,
    },
  };
}

export async function loadProfiles(): Promise<UserProfile[]> {
  try {
    const raw = await AsyncStorage.getItem(PROFILES_KEY);
    if (!raw) {
      await saveProfiles(DEFAULT_PROFILES);
      return DEFAULT_PROFILES;
    }
    const parsed = JSON.parse(raw) as UserProfilesPayload | UserProfile[];
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.profiles)
      ? parsed.profiles
      : [];

    const validList = rawList
      .map((item, idx) => sanitizeStoredProfile(item, idx))
      .filter((p): p is UserProfile => p !== null);

    return validList.length > 0 ? validList : DEFAULT_PROFILES;
  } catch {
    return DEFAULT_PROFILES;
  }
}

export async function saveProfiles(profiles: UserProfile[]): Promise<void> {
  const payload: UserProfilesPayload = { profiles };
  try {
    await AsyncStorage.setItem(PROFILES_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn("Không thể lưu hồ sơ vào AsyncStorage:", err);
  }
}

export async function resetDefaultProfiles(): Promise<UserProfile[]> {
  await saveProfiles(DEFAULT_PROFILES);
  return DEFAULT_PROFILES;
}

export async function loadHistory(): Promise<ScanHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item) => sanitizeStoredHistoryItem(item))
      .filter((item): item is ScanHistoryItem => item !== null)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function addHistoryItem(
  item: ScanHistoryItem
): Promise<ScanHistoryItem[]> {
  const existing = await loadHistory();
  const updated = [item, ...existing.filter((x) => x.id !== item.id)].slice(
    0,
    MAX_HISTORY_ITEMS
  );
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    const trimmed = updated.map((entry, idx) =>
      idx > 8 ? { ...entry, thumbnail_uri: undefined } : entry
    );
    try {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return existing;
    }
  }
}

export async function deleteHistoryItem(
  id: string
): Promise<ScanHistoryItem[]> {
  const existing = await loadHistory();
  const next = existing.filter((x) => x.id !== id);
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function clearHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function parseImportedProfilesJson(rawJson: string): UserProfile[] {
  const trimmed = (rawJson || "").trim();
  if (!trimmed) {
    throw new Error("Nội dung mã sao lưu đang trống.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(
      "Định dạng JSON không hợp lệ. Hãy dán đúng toàn bộ đoạn mã sao lưu hồ sơ của SafeScan AI."
    );
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as UserProfilesPayload).profiles)
    ? (parsed as UserProfilesPayload).profiles
    : [];

  const valid = rawList
    .map((item, idx) => sanitizeStoredProfile(item, idx))
    .filter((p): p is UserProfile => p !== null);

  if (valid.length === 0) {
    throw new Error(
      "Không tìm thấy hồ sơ hợp lệ nào trong dữ liệu vừa dán."
    );
  }

  return valid.slice(0, 15);
}

export async function loadSettings(): Promise<AppSettings> {
  const envKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim() || "";
  const envModel =
    process.env.EXPO_PUBLIC_GEMINI_MODEL?.trim() || "gemini-flash-latest";
  const envProxy = process.env.EXPO_PUBLIC_API_PROXY_URL?.trim() || "";
  const envShopee =
    process.env.EXPO_PUBLIC_SHOPEE_AFFILIATE_ID?.trim() || "safescan_vn";
  const envLazada =
    process.env.EXPO_PUBLIC_LAZADA_AFFILIATE_ID?.trim() || "safescan_vn";

  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        apiKey: envKey,
        model: envModel,
        proxyUrl: envProxy,
        shopeeAffiliateId: envShopee,
        lazadaAffiliateId: envLazada,
        autoSpeakResult: false,
        seniorLargeText: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      apiKey:
        typeof parsed?.apiKey === "string"
          ? parsed.apiKey.trim() || envKey
          : envKey,
      model:
        typeof parsed?.model === "string"
          ? parsed.model.trim() || envModel
          : envModel,
      proxyUrl:
        typeof parsed?.proxyUrl === "string"
          ? parsed.proxyUrl.trim() || envProxy
          : envProxy,
      shopeeAffiliateId:
        typeof parsed?.shopeeAffiliateId === "string" &&
        parsed.shopeeAffiliateId.trim()
          ? parsed.shopeeAffiliateId.trim()
          : envShopee,
      lazadaAffiliateId:
        typeof parsed?.lazadaAffiliateId === "string" &&
        parsed.lazadaAffiliateId.trim()
          ? parsed.lazadaAffiliateId.trim()
          : envLazada,
      autoSpeakResult: Boolean(parsed?.autoSpeakResult),
      seniorLargeText: Boolean(parsed?.seniorLargeText),
    };
  } catch {
    return {
      apiKey: envKey,
      model: envModel,
      proxyUrl: envProxy,
      shopeeAffiliateId: envShopee,
      lazadaAffiliateId: envLazada,
    };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        apiKey: settings.apiKey.trim(),
        model: settings.model.trim() || "gemini-flash-latest",
        proxyUrl: (settings.proxyUrl || "").trim().replace(/\/+$/, ""),
        shopeeAffiliateId:
          (settings.shopeeAffiliateId || "").trim() || "safescan_vn",
        lazadaAffiliateId:
          (settings.lazadaAffiliateId || "").trim() || "safescan_vn",
        autoSpeakResult: Boolean(settings.autoSpeakResult),
        seniorLargeText: Boolean(settings.seniorLargeText),
      })
    );
  } catch (err) {
    console.warn("Không thể lưu cài đặt:", err);
  }
}

export async function loadAffiliateStats(): Promise<AffiliateClickStats> {
  try {
    const raw = await AsyncStorage.getItem(AFFILIATE_STATS_KEY);
    if (!raw) {
      return { totalClicks: 0, shopeeClicks: 0, lazadaClicks: 0, byProduct: {} };
    }
    const parsed = JSON.parse(raw) as Partial<AffiliateClickStats>;
    return {
      totalClicks: Number(parsed.totalClicks || 0),
      shopeeClicks: Number(parsed.shopeeClicks || 0),
      lazadaClicks: Number(parsed.lazadaClicks || 0),
      byProduct:
        parsed.byProduct && typeof parsed.byProduct === "object"
          ? parsed.byProduct
          : {},
    };
  } catch {
    return { totalClicks: 0, shopeeClicks: 0, lazadaClicks: 0, byProduct: {} };
  }
}

export async function recordAffiliateClick(
  productId: string,
  platform: "shopee" | "lazada"
): Promise<AffiliateClickStats> {
  const current = await loadAffiliateStats();
  const next: AffiliateClickStats = {
    totalClicks: current.totalClicks + 1,
    shopeeClicks:
      current.shopeeClicks + (platform === "shopee" ? 1 : 0),
    lazadaClicks:
      current.lazadaClicks + (platform === "lazada" ? 1 : 0),
    byProduct: {
      ...current.byProduct,
      [productId]: (current.byProduct[productId] || 0) + 1,
    },
  };
  try {
    await AsyncStorage.setItem(AFFILIATE_STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function loadShelfItems(): Promise<ShelfItem[]> {
  try {
    const raw = await AsyncStorage.getItem(SHELF_ITEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item, idx): ShelfItem | null => {
        const name = String(item.name ?? "").trim();
        if (!name) return null;
        const cat = String(item.category ?? "skincare");
        const category: ShelfItem["category"] =
          cat === "supplement" || cat === "food_daily" ? cat : "skincare";
        const ingredientsList = toStringArray(item.ingredientsList, 120);
        const ingredientsText =
          typeof item.ingredientsText === "string" && item.ingredientsText.trim()
            ? item.ingredientsText.trim()
            : ingredientsList.join(", ");
        const rawPao = Number(item.paoMonths || 0);
        const validPao: PaoMonthsOption | undefined =
          rawPao === 1 ||
          rawPao === 3 ||
          rawPao === 6 ||
          rawPao === 12 ||
          rawPao === 24
            ? (rawPao as PaoMonthsOption)
            : undefined;
        return {
          id: String(item.id ?? `shelf_${idx}_${Date.now()}`),
          profileId: String(item.profileId ?? "p1"),
          name,
          category,
          ingredientsText,
          ingredientsList,
          addedAt: String(item.addedAt ?? new Date().toISOString()),
          openedAt:
            typeof item.openedAt === "string" && item.openedAt.trim()
              ? item.openedAt.trim()
              : undefined,
          paoMonths: validPao,
        };
      })
      .filter((x): x is ShelfItem => x !== null);
  } catch {
    return [];
  }
}

export async function saveShelfItems(items: ShelfItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      SHELF_ITEMS_KEY,
      JSON.stringify(items.slice(0, 80))
    );
  } catch (err) {
    console.warn("Không thể lưu Tủ đồ:", err);
  }
}

export async function loadReactionLogs(): Promise<ReactionLogEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(REACTION_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item, idx): ReactionLogEntry | null => {
        const rawProducts = Array.isArray(item.consumedProducts)
          ? item.consumedProducts
          : [];
        const consumedProducts = rawProducts
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
          .map((p) => ({
            name: String(p.name ?? "Sản phẩm").trim() || "Sản phẩm",
            ingredientsList: toStringArray(p.ingredientsList, 120),
          }));
        if (consumedProducts.length === 0) return null;
        return {
          id: String(item.id ?? `react_${idx}_${Date.now()}`),
          profileId: String(item.profileId ?? "p1"),
          timestamp: String(item.timestamp ?? new Date().toISOString()),
          symptoms: toStringArray(item.symptoms, 20),
          notes: typeof item.notes === "string" ? item.notes : undefined,
          consumedProducts,
        };
      })
      .filter((x): x is ReactionLogEntry => x !== null);
  } catch {
    return [];
  }
}

export async function saveReactionLogs(
  logs: ReactionLogEntry[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      REACTION_LOGS_KEY,
      JSON.stringify(logs.slice(0, 50))
    );
  } catch (err) {
    console.warn("Không thể lưu Nhật ký kích ứng:", err);
  }
}

export async function loadShelfReminderSettings(): Promise<ShelfReminderSettings> {
  try {
    const raw = await AsyncStorage.getItem(SHELF_REMINDER_SETTINGS_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ShelfReminderSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      morningSkincareHour:
        typeof parsed.morningSkincareHour === "number"
          ? Math.max(0, Math.min(23, parsed.morningSkincareHour))
          : DEFAULT_REMINDER_SETTINGS.morningSkincareHour,
      morningSkincareMinute:
        typeof parsed.morningSkincareMinute === "number"
          ? Math.max(0, Math.min(59, parsed.morningSkincareMinute))
          : DEFAULT_REMINDER_SETTINGS.morningSkincareMinute,
      nightSkincareHour:
        typeof parsed.nightSkincareHour === "number"
          ? Math.max(0, Math.min(23, parsed.nightSkincareHour))
          : DEFAULT_REMINDER_SETTINGS.nightSkincareHour,
      nightSkincareMinute:
        typeof parsed.nightSkincareMinute === "number"
          ? Math.max(0, Math.min(59, parsed.nightSkincareMinute))
          : DEFAULT_REMINDER_SETTINGS.nightSkincareMinute,
      supplementRemindersEnabled:
        parsed.supplementRemindersEnabled !== undefined
          ? Boolean(parsed.supplementRemindersEnabled)
          : true,
      paoExpiryAlertsEnabled:
        parsed.paoExpiryAlertsEnabled !== undefined
          ? Boolean(parsed.paoExpiryAlertsEnabled)
          : true,
      lastSyncedCount:
        typeof parsed.lastSyncedCount === "number"
          ? parsed.lastSyncedCount
          : undefined,
      lastSyncedAt:
        typeof parsed.lastSyncedAt === "string"
          ? parsed.lastSyncedAt
          : undefined,
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export async function saveShelfReminderSettings(
  next: ShelfReminderSettings
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      SHELF_REMINDER_SETTINGS_KEY,
      JSON.stringify(next)
    );
  } catch {
    // ignore
  }
}

export async function loadDailyCompletedMap(
  dateKey: string
): Promise<Record<string, string[]>> {
  try {
    const raw = await AsyncStorage.getItem(DAILY_CHECKLIST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      dateKey?: string;
      byProfile?: Record<string, string[]>;
    };
    // Tự động làm mới sang ngày mới vào 00:00 mỗi ngày!
    if (parsed.dateKey !== dateKey || !parsed.byProfile) {
      return {};
    }
    return parsed.byProfile;
  } catch {
    return {};
  }
}

export async function saveDailyCompletedMap(
  dateKey: string,
  byProfile: Record<string, string[]>
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      DAILY_CHECKLIST_KEY,
      JSON.stringify({ dateKey, byProfile })
    );
  } catch {
    // ignore
  }
}

export async function loadMedications(): Promise<MedicationItem[]> {
  try {
    const raw = await AsyncStorage.getItem(MEDICATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === "object"))
      .map((it, idx): MedicationItem | null => {
        const brandName = String(it.brandName ?? "").trim();
        if (!brandName) return null;
        return {
          id: String(it.id ?? `med_${idx}_${Date.now()}`),
          profileId: String(it.profileId ?? "p1"),
          brandName: brandName.slice(0, 120),
          activeSubstancesText: String(
            it.activeSubstancesText ?? brandName
          )
            .trim()
            .slice(0, 260),
          dosageNote:
            typeof it.dosageNote === "string" && it.dosageNote.trim()
              ? it.dosageNote.trim().slice(0, 160)
              : undefined,
          addedAt: String(it.addedAt ?? new Date().toISOString()),
        };
      })
      .filter((x): x is MedicationItem => x !== null);
  } catch {
    return [];
  }
}

export async function saveMedications(items: MedicationItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      MEDICATIONS_KEY,
      JSON.stringify(items.slice(0, 60))
    );
  } catch (err) {
    console.warn("Không thể lưu Tủ thuốc:", err);
  }
}
