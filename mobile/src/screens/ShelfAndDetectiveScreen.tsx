import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  MedicationItem,
  PaoMonthsOption,
  ReactionLogEntry,
  ScanHistoryItem,
  ShelfCategory,
  ShelfItem,
  ShelfReminderSettings,
  UserProfile,
} from "../types/safescan";
import {
  resolveSkincareRoutine,
  resolveSupplementSchedule,
  SAMPLE_SKINCARE_SHELF_TEMPLATE,
  SAMPLE_SUPPLEMENT_SHELF_TEMPLATE,
} from "../lib/routineResolverService";
import {
  buildTodayActionChecklist,
  DEFAULT_REMINDER_SETTINGS,
  evaluateItemPao,
  getLocalDateKey,
  inferDefaultPaoMonths,
  PAO_MONTH_OPTIONS,
} from "../lib/paoAndReminderService";
import {
  syncShelfRemindersWithOS,
  triggerInstantTestNotification,
} from "../lib/localNotificationBridge";
import {
  loadDailyCompletedMap,
  loadShelfReminderSettings,
  saveDailyCompletedMap,
  saveShelfReminderSettings,
} from "../lib/storage";
import {
  COMMON_REACTION_SYMPTOMS,
  investigateHiddenCulprits,
} from "../lib/reactionDetectiveService";
import { auditMedicationCabinet } from "../lib/drugInteractionService";
import MedicationGuardSection from "../components/MedicationGuardSection";
import HistoryScreen from "./HistoryScreen";

interface ShelfAndDetectiveScreenProps {
  profiles: UserProfile[];
  shelfItems: ShelfItem[];
  onSaveShelfItems: (next: ShelfItem[]) => void;
  medications: MedicationItem[];
  onSaveMedications: (next: MedicationItem[]) => void;
  hasApiKey: boolean;
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  onOpenApiSettings: () => void;
  reactionLogs: ReactionLogEntry[];
  onSaveReactionLogs: (next: ReactionLogEntry[]) => void;
  onAddAllergyToProfile: (profileId: string, allergyName: string) => void;
  history: ScanHistoryItem[];
  onSelectHistoryItem: (item: ScanHistoryItem) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearAllHistory: () => void;
  onGoToScan: () => void;
}

type HubSection = "shelf" | "meds" | "detective" | "history";

const SAMPLE_DETECTIVE_PRODUCTS = [
  {
    name: "Toner Hoa Hồng Cấp Ẩm Mới Mua",
    ingredientsList: [
      "Water",
      "Glycerin",
      "Alcohol Denat.",
      "Polysorbate 20",
      "Parfum (Fragrance)",
      "Phenoxyethanol",
    ],
  },
  {
    name: "Mặt Nạ Giấy Dưỡng Trắng Buổi Tối",
    ingredientsList: [
      "Aqua",
      "Butylene Glycol",
      "Niacinamide",
      "Polysorbate 80",
      "Fragrance",
      "Xanthan Gum",
    ],
  },
  {
    name: "Kem Lót Trang Điểm Kiềm Dầu",
    ingredientsList: [
      "Water",
      "Dimethicone",
      "Isopropyl Myristate",
      "Parfum",
      "Tocopherol",
    ],
  },
];

const MORNING_PRESETS = [
  { label: "07:00", hour: 7, minute: 0 },
  { label: "07:30", hour: 7, minute: 30 },
  { label: "08:00", hour: 8, minute: 0 },
];

const NIGHT_PRESETS = [
  { label: "21:00", hour: 21, minute: 0 },
  { label: "21:30", hour: 21, minute: 30 },
  { label: "22:00", hour: 22, minute: 0 },
];

function shiftDaysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setTime(d.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

export default function ShelfAndDetectiveScreen({
  profiles,
  shelfItems,
  onSaveShelfItems,
  medications,
  onSaveMedications,
  hasApiKey,
  apiKey,
  proxyUrl,
  model,
  onOpenApiSettings,
  reactionLogs,
  onSaveReactionLogs,
  onAddAllergyToProfile,
  history,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  onClearAllHistory,
  onGoToScan,
}: ShelfAndDetectiveScreenProps) {
  const [section, setSection] = useState<HubSection>("shelf");
  const [activeProfileId, setActiveProfileId] = useState<string>(
    profiles[0]?.id || "p1"
  );

  // State cài đặt Nhắc lịch tự động & Checklist hoàn thành hôm nay
  const [reminderSettings, setReminderSettings] =
    useState<ShelfReminderSettings>(DEFAULT_REMINDER_SETTINGS);
  const [dailyCompletedByProfile, setDailyCompletedByProfile] = useState<
    Record<string, string[]>
  >({});
  const [isSyncingReminders, setIsSyncingReminders] = useState(false);
  const [expandedPaoItemId, setExpandedPaoItemId] = useState<string | null>(
    null
  );

  // Modal thêm thủ công vào Tủ Đồ
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<ShelfCategory>("skincare");
  const [newIngredients, setNewIngredients] = useState("");
  const [newPaoMonths, setNewPaoMonths] = useState<PaoMonthsOption>(6);
  const [newOpenedPreset, setNewOpenedPreset] = useState<
    "today" | "60d" | "unopened"
  >("today");

  // State cho Reaction Detective (Truy tìm thủ phạm ẩn 48h)
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([
    COMMON_REACTION_SYMPTOMS[1],
  ]);
  const [selectedProductKeys, setSelectedProductKeys] = useState<string[]>([]);
  const [activeInspectLogId, setActiveInspectLogId] = useState<string | null>(
    null
  );

  const todayKey = getLocalDateKey();

  useEffect(() => {
    (async () => {
      const [storedReminder, storedChecklist] = await Promise.all([
        loadShelfReminderSettings(),
        loadDailyCompletedMap(todayKey),
      ]);
      setReminderSettings(storedReminder);
      setDailyCompletedByProfile(storedChecklist);
    })();
  }, [todayKey]);

  // Tự động gợi ý PAO thông minh khi người dùng nhập tên sản phẩm trong Modal thêm mới
  useEffect(() => {
    if (!newName.trim() && !newIngredients.trim()) return;
    setNewPaoMonths(
      inferDefaultPaoMonths(newName, newCategory, newIngredients)
    );
  }, [newName, newCategory, newIngredients]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const myShelf = useMemo(
    () => shelfItems.filter((x) => x.profileId === activeProfile?.id),
    [shelfItems, activeProfile]
  );

  const skincarePlan = useMemo(
    () => resolveSkincareRoutine(myShelf),
    [myShelf]
  );
  const supplementPlan = useMemo(
    () => resolveSupplementSchedule(myShelf),
    [myShelf]
  );

  const completedTodayIds = useMemo(
    () => dailyCompletedByProfile[activeProfile?.id || "p1"] || [],
    [dailyCompletedByProfile, activeProfile]
  );

  const todayChecklist = useMemo(
    () =>
      buildTodayActionChecklist({
        shelfItems: myShelf,
        skincarePlan,
        supplementPlan,
        completedTaskIds: completedTodayIds,
        reminderSettings,
      }),
    [myShelf, skincarePlan, supplementPlan, completedTodayIds, reminderSettings]
  );

  const paoEvaluationsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateItemPao>>();
    for (const item of myShelf) {
      map.set(item.id, evaluateItemPao(item));
    }
    return map;
  }, [myShelf]);

  const expiredCount = useMemo(
    () =>
      Array.from(paoEvaluationsMap.values()).filter(
        (v) => v.status === "EXPIRED"
      ).length,
    [paoEvaluationsMap]
  );

  const expiringSoonCount = useMemo(
    () =>
      Array.from(paoEvaluationsMap.values()).filter(
        (v) => v.status === "EXPIRING_SOON"
      ).length,
    [paoEvaluationsMap]
  );

  const syncRemindersAndPersist = async (
    nextSettings: ShelfReminderSettings,
    targetShelf: ShelfItem[] = myShelf
  ) => {
    setIsSyncingReminders(true);
    try {
      const skPlan = resolveSkincareRoutine(targetShelf);
      const spPlan = resolveSupplementSchedule(targetShelf);
      const res = await syncShelfRemindersWithOS({
        profileName: activeProfile?.name || "Bạn",
        shelfItems: targetShelf,
        skincarePlan: skPlan,
        supplementPlan: spPlan,
        settings: nextSettings,
      });

      if (nextSettings.enabled && !res.granted) {
        const reverted: ShelfReminderSettings = {
          ...nextSettings,
          enabled: false,
          lastSyncedCount: 0,
        };
        setReminderSettings(reverted);
        await saveShelfReminderSettings(reverted);
        Alert.alert(
          "Chưa cấp quyền Thông báo",
          "Vui lòng bật quyền Thông báo (Notifications) cho Expo Go / SafeScan AI trong Cài đặt điện thoại để nhận chuông nhắc giờ uống Vitamin & Skincare."
        );
        return;
      }

      const updated: ShelfReminderSettings = {
        ...nextSettings,
        lastSyncedCount: res.scheduledCount,
        lastSyncedAt: new Date().toISOString(),
      };
      setReminderSettings(updated);
      await saveShelfReminderSettings(updated);
    } finally {
      setIsSyncingReminders(false);
    }
  };

  // Nếu người dùng đang bật Nhắc lịch mà thêm/sửa/xóa món trong Tủ Đồ -> tự cập nhật lại lịch chuông
  const saveShelfAndResyncIfNeeded = (nextAllItems: ShelfItem[]) => {
    onSaveShelfItems(nextAllItems);
    if (reminderSettings.enabled && activeProfile) {
      const updatedMyShelf = nextAllItems.filter(
        (x) => x.profileId === activeProfile.id
      );
      syncRemindersAndPersist(reminderSettings, updatedMyShelf).catch(() => {});
    }
  };

  const handleToggleTaskDone = async (taskId: string) => {
    if (!activeProfile) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const currentList = dailyCompletedByProfile[activeProfile.id] || [];
    const nextList = currentList.includes(taskId)
      ? currentList.filter((id) => id !== taskId)
      : [...currentList, taskId];
    const nextMap = {
      ...dailyCompletedByProfile,
      [activeProfile.id]: nextList,
    };
    setDailyCompletedByProfile(nextMap);
    await saveDailyCompletedMap(todayKey, nextMap);
  };

  const handleUpdateItemPao = (
    itemId: string,
    patch: Partial<Pick<ShelfItem, "paoMonths" | "openedAt">>
  ) => {
    Haptics.selectionAsync().catch(() => {});
    const nextAll = shelfItems.map((it) =>
      it.id === itemId ? { ...it, ...patch } : it
    );
    saveShelfAndResyncIfNeeded(nextAll);
  };

  const handleTestInstantPing = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    const ok = await triggerInstantTestNotification(
      activeProfile?.name || "Bạn"
    );
    if (!ok) {
      Alert.alert(
        "Cần quyền Thông báo",
        "Hãy cho phép quyền Thông báo trong Cài đặt máy để nhận chuông thử nhé."
      );
      return;
    }
    Alert.alert(
      "Đã lên chuông thử sau 3 giây! 🔔",
      "Bạn có thể giữ nguyên màn hình hoặc bấm nút nguồn khóa màn hình ngay bây giờ để xem thông báo nhắc việc hiện lên."
    );
  };

  // Nguồn sản phẩm có thể tích chọn trong 48h qua: Tủ đồ + Lịch sử quét gần đây
  const selectable48hPool = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; sourceBadge: string; ingredientsList: string[] }
    >();

    for (const s of myShelf) {
      map.set(`shelf_${s.id}`, {
        key: `shelf_${s.id}`,
        name: s.name,
        sourceBadge: "Tủ đồ",
        ingredientsList: s.ingredientsList,
      });
    }

    for (const h of history) {
      if ((h.analysis.detected_ingredients || []).length === 0) continue;
      const k = `hist_${h.id}`;
      map.set(k, {
        key: k,
        name: h.analysis.product_name,
        sourceBadge: "Vừa quét",
        ingredientsList: h.analysis.detected_ingredients,
      });
    }

    return Array.from(map.values());
  }, [myShelf, history]);

  const myLogs = useMemo(
    () => reactionLogs.filter((l) => l.profileId === activeProfile?.id),
    [reactionLogs, activeProfile]
  );

  const inspectedLog = useMemo(() => {
    if (activeInspectLogId) {
      return myLogs.find((l) => l.id === activeInspectLogId) || myLogs[0] || null;
    }
    return myLogs[0] || null;
  }, [myLogs, activeInspectLogId]);

  const suspects = useMemo(() => {
    if (!inspectedLog || !activeProfile) return [];
    return investigateHiddenCulprits({
      targetLog: inspectedLog,
      allProfileLogs: myLogs,
      profile: activeProfile,
    });
  }, [inspectedLog, myLogs, activeProfile]);

  const handleLoadSampleShelf = (kind: "skincare" | "supplement") => {
    if (!activeProfile) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    const templates =
      kind === "skincare"
        ? SAMPLE_SKINCARE_SHELF_TEMPLATE
        : SAMPLE_SUPPLEMENT_SHELF_TEMPLATE;

    const existingNames = new Set(myShelf.map((x) => x.name.toLowerCase()));
    const created: ShelfItem[] = templates
      .filter((t) => !existingNames.has(t.name.toLowerCase()))
      .map((tpl, idx) => {
        // Minh họa thực tế: Lọ Serum Vitamin C trong bộ mẫu đã khui 82 ngày trước (PAO 3M = 90 ngày -> còn 8 ngày là hết hạn mở nắp!)
        const isVitCSample = tpl.name.toLowerCase().includes("vitamin c");
        const paoMonths =
          tpl.paoMonths ||
          inferDefaultPaoMonths(tpl.name, tpl.category, tpl.ingredientsText);
        return {
          ...tpl,
          id: `sample_${kind}_${Date.now()}_${idx}`,
          profileId: activeProfile.id,
          addedAt: new Date().toISOString(),
          openedAt: isVitCSample ? shiftDaysAgoIso(82) : shiftDaysAgoIso(15),
          paoMonths,
        };
      });

    saveShelfAndResyncIfNeeded([...created, ...shelfItems]);
  };

  const handleAddManualShelfItem = () => {
    if (!activeProfile || !newName.trim() || !newIngredients.trim()) return;
    const ingList = newIngredients
      .split(/[,;\n|]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const openedAt =
      newOpenedPreset === "unopened"
        ? undefined
        : newOpenedPreset === "60d"
        ? shiftDaysAgoIso(60)
        : new Date().toISOString();

    const item: ShelfItem = {
      id: `shelf_${Date.now()}`,
      profileId: activeProfile.id,
      name: newName.trim(),
      category: newCategory,
      ingredientsText: newIngredients.trim(),
      ingredientsList: ingList,
      addedAt: new Date().toISOString(),
      openedAt,
      paoMonths: newPaoMonths,
    };

    saveShelfAndResyncIfNeeded([item, ...shelfItems]);
    setNewName("");
    setNewIngredients("");
    setNewOpenedPreset("today");
    setAddModalOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const toggleSymptom = (sym: string) => {
    if (selectedSymptoms.includes(sym)) {
      setSelectedSymptoms(selectedSymptoms.filter((s) => s !== sym));
    } else {
      setSelectedSymptoms([...selectedSymptoms, sym]);
    }
  };

  const toggleProductKey = (key: string) => {
    if (selectedProductKeys.includes(key)) {
      setSelectedProductKeys(selectedProductKeys.filter((k) => k !== key));
    } else {
      setSelectedProductKeys([...selectedProductKeys, key]);
    }
  };

  const handleRunDetectiveAnalysis = () => {
    if (!activeProfile) return;
    if (selectedSymptoms.length === 0) {
      Alert.alert(
        "Chọn triệu chứng",
        "Vui lòng chọn ít nhất 1 triệu chứng bạn gặp phải."
      );
      return;
    }
    const chosenProducts = selectable48hPool
      .filter((p) => selectedProductKeys.includes(p.key))
      .map((p) => ({
        name: p.name,
        ingredientsList: p.ingredientsList,
      }));

    if (chosenProducts.length < 2) {
      Alert.alert(
        "Chọn ít nhất 2 sản phẩm",
        "Hãy tích chọn từ 2 sản phẩm trở lên đã dùng trong 48h qua (hoặc bấm 'Chạy thử ca mẫu 48h') để thuật toán tìm giao điểm chất tình nghi."
      );
      return;
    }

    const newLog: ReactionLogEntry = {
      id: `react_${Date.now()}`,
      profileId: activeProfile.id,
      timestamp: new Date().toISOString(),
      symptoms: selectedSymptoms,
      consumedProducts: chosenProducts,
    };

    const updated = [newLog, ...reactionLogs];
    onSaveReactionLogs(updated);
    setActiveInspectLogId(newLog.id);
    setSelectedProductKeys([]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const handleRunSampleDetectiveCase = () => {
    if (!activeProfile) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const sampleLog: ReactionLogEntry = {
      id: `react_sample_${Date.now()}`,
      profileId: activeProfile.id,
      timestamp: new Date().toISOString(),
      symptoms: [
        "Nổi mề đay / Mẩn ngứa da",
        "Lên mụn ẩn / Mụn li ti hàng loạt",
      ],
      consumedProducts: SAMPLE_DETECTIVE_PRODUCTS,
    };
    const updated = [sampleLog, ...reactionLogs];
    onSaveReactionLogs(updated);
    setActiveInspectLogId(sampleLog.id);
  };

  const completedCount = todayChecklist.tasks.filter((t) => t.completed).length;
  const totalTodayCount = todayChecklist.tasks.length;
  const completionPct =
    totalTodayCount > 0
      ? Math.round((completedCount / totalTodayCount) * 100)
      : 0;

  const myMedsForBadge = useMemo(
    () => medications.filter((m) => m.profileId === activeProfile?.id),
    [medications, activeProfile]
  );
  const medAuditBadge = useMemo(
    () =>
      activeProfile
        ? auditMedicationCabinet({
            medications: myMedsForBadge,
            shelfItems: myShelf,
            profile: activeProfile,
          })
        : null,
    [myMedsForBadge, myShelf, activeProfile]
  );
  const hasMedDanger = Boolean(
    medAuditBadge &&
      (medAuditBadge.duplicateAlerts.length > 0 ||
        medAuditBadge.profileContraindications.length > 0)
  );

  return (
    <View style={{ flex: 1 }}>
      {/* Thanh chuyển 4 phân mục giữ chân hàng ngày */}
      <View style={styles.topSegmentWrap}>
        {(
          [
            {
              key: "shelf",
              label:
                expiredCount > 0
                  ? `🧴 Tủ Đồ ⚠️`
                  : `🧴 Tủ Đồ (${shelfItems.length})`,
            },
            {
              key: "meds",
              label: hasMedDanger
                ? `💊 Thuốc 🚨`
                : `💊 Thuốc (${medications.length})`,
            },
            { key: "detective", label: "🕵️ Kích Ứng" },
            { key: "history", label: `🕘 Lịch Sử` },
          ] as Array<{ key: HubSection; label: string }>
        ).map((tab) => {
          const active = section === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSection(tab.key);
              }}
              style={[styles.segBtn, active && styles.segBtnActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {section === "history" ? (
        <HistoryScreen
          history={history}
          onSelectItem={onSelectHistoryItem}
          onDeleteItem={onDeleteHistoryItem}
          onClearAll={onClearAllHistory}
          onGoToScan={onGoToScan}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Chọn thành viên sở hữu Tủ Đồ / Nhật Ký */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {profiles.map((p) => {
              const on = p.id === activeProfile?.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setActiveProfileId(p.id)}
                  style={[styles.memberPill, on && styles.memberPillOn]}
                >
                  <Text>{p.avatar || "🧑"}</Text>
                  <Text
                    style={[styles.memberPillText, on && { color: "#ffffff" }]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {section === "shelf" ? (
            <>
              {/* Header Tủ Đồ Cá Nhân */}
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tagGreen}>
                      DAILY ASSISTANT • PAO & SMART REMINDERS
                    </Text>
                    <Text style={styles.cardTitle}>
                      Trợ Lý Tủ Đồ & Nhắc Lịch Hôm Nay
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setAddModalOpen(true)}
                    style={styles.addBtn}
                  >
                    <Ionicons name="add" size={16} color="#ffffff" />
                    <Text style={styles.addBtnText}>Thêm món</Text>
                  </Pressable>
                </View>

                <Text style={styles.subHint}>
                  Tự động xếp lịch bôi Sáng / Tối Chẵn – Lẻ, chia giờ uống Vitamin, đếm ngược Hạn mở nắp (PAO) và bắn chuông nhắc việc Offline trên điện thoại.
                </Text>

                {/* Nút nạp nhanh Tủ mẫu để trải nghiệm ngay */}
                <View style={styles.sampleButtonsRow}>
                  <Pressable
                    onPress={() => handleLoadSampleShelf("skincare")}
                    style={styles.sampleOutlineBtn}
                  >
                    <Text style={styles.sampleOutlineText}>
                      + Tủ Skincare mẫu (Vit C sắp hết PAO 3M, Retinol, BHA)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleLoadSampleShelf("supplement")}
                    style={styles.sampleOutlineBtn}
                  >
                    <Text style={styles.sampleOutlineText}>
                      + Tủ Vitamin mẫu (Sắt, Canxi, Kẽm, Đồng)
                    </Text>
                  </Pressable>
                </View>
              </View>

              {myShelf.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="cube-outline" size={34} color="#94a3b8" />
                  <Text style={styles.emptyTitle}>
                    Tủ đồ của {activeProfile?.name} đang trống
                  </Text>
                  <Text style={styles.emptyDesc}>
                    Chạm 1 trong 2 nút Tủ mẫu phía trên để xem ngay Bảng Nhắc Việc Hôm Nay, đếm ngược Hạn mở nắp PAO và chuông báo tự động!
                  </Text>
                </View>
              ) : (
                <>
                  {/* CẢNH BÁO ĐẦU TRANG NẾU CÓ LỌ QUÁ HẠN / SẮP HẾT HẠN MỞ NẮP PAO */}
                  {(expiredCount > 0 || expiringSoonCount > 0) && (
                    <View
                      style={[
                        styles.paoTopAlertCard,
                        expiredCount > 0
                          ? styles.paoTopAlertDanger
                          : styles.paoTopAlertWarn,
                      ]}
                    >
                      <Ionicons
                        name={expiredCount > 0 ? "alert-circle" : "time"}
                        size={22}
                        color={expiredCount > 0 ? "#be123c" : "#b45309"}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.paoTopAlertTitle,
                            {
                              color: expiredCount > 0 ? "#881337" : "#78350f",
                            },
                          ]}
                        >
                          {expiredCount > 0
                            ? `Phát hiện ${expiredCount} sản phẩm đã quá hạn mở nắp (PAO)!`
                            : `Có ${expiringSoonCount} sản phẩm sắp hết hạn mở nắp trong <= 14 ngày`}
                        </Text>
                        <Text style={styles.paoTopAlertSub}>
                          {expiredCount > 0
                            ? "Hệ thống đã tự động loại sản phẩm quá hạn khỏi chuông nhắc để tránh kích ứng da / đau bụng."
                            : "Kiểm tra màu sắc, mùi hương dưới danh sách Tủ đồ bên dưới để chủ động thay mới."}
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* KHỐI 1: VIỆC CẦN LÀM HÔM NAY (TODAY'S SMART CHECKLIST) */}
                  {todayChecklist.tasks.length > 0 && (
                    <View style={styles.todayCard}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.todayBadge}>
                            📅 LỊCH DÙNG HÔM NAY •{" "}
                            {todayChecklist.dayModeLabel.toUpperCase()}
                          </Text>
                          <Text style={styles.sectionHeaderTitle}>
                            Checklist Uống & Bôi Trong Ngày
                          </Text>
                        </View>
                        <View style={styles.progressCounterPill}>
                          <Text style={styles.progressCounterText}>
                            {completedCount}/{totalTodayCount} cữ ({completionPct}%)
                          </Text>
                        </View>
                      </View>

                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${completionPct}%` },
                          ]}
                        />
                      </View>

                      <View style={{ gap: 9 }}>
                        {todayChecklist.tasks.map((task) => (
                          <Pressable
                            key={task.taskId}
                            onPress={() => handleToggleTaskDone(task.taskId)}
                            style={[
                              styles.todayTaskBox,
                              task.completed && styles.todayTaskBoxDone,
                            ]}
                          >
                            <View style={styles.rowBetween}>
                              <View
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 8,
                                  flex: 1,
                                }}
                              >
                                <Ionicons
                                  name={
                                    task.completed
                                      ? "checkmark-circle"
                                      : "ellipse-outline"
                                  }
                                  size={22}
                                  color={
                                    task.completed ? "#059669" : "#64748b"
                                  }
                                />
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={[
                                      styles.todayTaskTitle,
                                      task.completed &&
                                        styles.todayTaskTitleDone,
                                    ]}
                                  >
                                    {task.title}
                                  </Text>
                                  <Text style={styles.todayTaskSub}>
                                    {task.subtitle}
                                  </Text>
                                </View>
                              </View>

                              <View style={styles.clockPill}>
                                <Ionicons
                                  name="alarm-outline"
                                  size={12}
                                  color="#0f766e"
                                />
                                <Text style={styles.clockPillText}>
                                  {task.timeBadge}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.todaySubItemsList}>
                              {task.items.map((sub, sIdx) => (
                                <View
                                  key={`${sub.itemId}-${sIdx}`}
                                  style={styles.todaySubItemRow}
                                >
                                  <Text style={styles.todayBullet}>•</Text>
                                  <View style={{ flex: 1 }}>
                                    <Text
                                      style={[
                                        styles.todaySubItemName,
                                        sub.isExpiredPao && {
                                          color: "#be123c",
                                          textDecorationLine: "line-through",
                                        },
                                      ]}
                                    >
                                      {sub.name}
                                    </Text>
                                    {sub.isExpiredPao ? (
                                      <Text style={styles.todayExpiredWarn}>
                                        ⛔ Đã quá hạn mở nắp PAO — Ngưng dùng lọ này!
                                      </Text>
                                    ) : sub.isExpiringSoonPao ? (
                                      <Text style={styles.todaySoonWarn}>
                                        ⚠️ Sắp hết hạn mở nắp — nhớ kiểm tra màu/mùi
                                      </Text>
                                    ) : null}
                                  </View>
                                </View>
                              ))}
                            </View>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* KHỐI 2: CÀI ĐẶT NHẮC LỊCH TỰ ĐỘNG TRÊN ĐIỆN THOẠI ($0 LOCAL NOTIFICATIONS) */}
                  <View style={styles.reminderCard}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.reminderTag}>
                          🔔 CHUÔNG NHẮC TỰ ĐỘNG TRÊN ĐIỆN THOẠI
                        </Text>
                        <Text style={styles.sectionHeaderTitle}>
                          Nhắc Giờ Vitamin, Lịch Chẵn/Lẻ & PAO
                        </Text>
                      </View>
                      <Switch
                        value={reminderSettings.enabled}
                        disabled={isSyncingReminders}
                        trackColor={{ false: "#cbd5e1", true: "#10b981" }}
                        thumbColor="#ffffff"
                        onValueChange={(val) => {
                          Haptics.selectionAsync().catch(() => {});
                          syncRemindersAndPersist({
                            ...reminderSettings,
                            enabled: val,
                          });
                        }}
                      />
                    </View>

                    <Text style={styles.subHint}>
                      Hoạt động 100% Offline trên máy: Tự nhắc giờ uống Sắt/Canxi/Kẽm, nhắc tối nay bôi Retinol (T2-4-6) hay BHA (T3-5-7) và báo trước 7 ngày khi lọ mỹ phẩm sắp hết hạn mở nắp.
                    </Text>

                    {/* Chọn nhanh giờ nhắc Skincare Sáng & Tối */}
                    <View style={styles.timePresetSection}>
                      <View style={styles.timePresetRow}>
                        <Text style={styles.timePresetLabel}>
                          🌅 Giờ nhắc Sáng:
                        </Text>
                        <View style={{ flexDirection: "row", gap: 6 }}>
                          {MORNING_PRESETS.map((p) => {
                            const selected =
                              reminderSettings.morningSkincareHour === p.hour &&
                              reminderSettings.morningSkincareMinute ===
                                p.minute;
                            return (
                              <Pressable
                                key={p.label}
                                onPress={() => {
                                  const next = {
                                    ...reminderSettings,
                                    morningSkincareHour: p.hour,
                                    morningSkincareMinute: p.minute,
                                  };
                                  syncRemindersAndPersist(next);
                                }}
                                style={[
                                  styles.timeChip,
                                  selected && styles.timeChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.timeChipText,
                                    selected && { color: "#ffffff" },
                                  ]}
                                >
                                  {p.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View style={styles.timePresetRow}>
                        <Text style={styles.timePresetLabel}>
                          🌙 Giờ nhắc Tối:
                        </Text>
                        <View style={{ flexDirection: "row", gap: 6 }}>
                          {NIGHT_PRESETS.map((p) => {
                            const selected =
                              reminderSettings.nightSkincareHour === p.hour &&
                              reminderSettings.nightSkincareMinute === p.minute;
                            return (
                              <Pressable
                                key={p.label}
                                onPress={() => {
                                  const next = {
                                    ...reminderSettings,
                                    nightSkincareHour: p.hour,
                                    nightSkincareMinute: p.minute,
                                  };
                                  syncRemindersAndPersist(next);
                                }}
                                style={[
                                  styles.timeChip,
                                  selected && styles.timeChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.timeChipText,
                                    selected && { color: "#ffffff" },
                                  ]}
                                >
                                  {p.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>

                    {reminderSettings.enabled && (
                      <View style={styles.syncedStatusBanner}>
                        <Ionicons
                          name="checkmark-done-circle"
                          size={17}
                          color="#047857"
                        />
                        <Text style={styles.syncedStatusText}>
                          Đã nạp{" "}
                          {reminderSettings.lastSyncedCount ?? 0} mốc chuông nhắc tự động vào hệ điều hành cho{" "}
                          {activeProfile?.name}!
                        </Text>
                      </View>
                    )}

                    <Pressable
                      onPress={handleTestInstantPing}
                      style={styles.testPingBtn}
                    >
                      <Ionicons
                        name="notifications-outline"
                        size={16}
                        color="#4338ca"
                      />
                      <Text style={styles.testPingText}>
                        Bắn thử chuông thông báo ngay (sau 3 giây)
                      </Text>
                    </Pressable>
                  </View>

                  {/* KHỐI 3: TỦ SẢN PHẨM & HẠN DÙNG SAU MỞ NẮP (PAO TRACKER) */}
                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sectionHeaderTitle}>
                          ⏳ Quản Lý Hạn Mở Nắp (PAO) ({myShelf.length} món)
                        </Text>
                        <Text style={styles.subHint}>
                          Chạm vào từng món để chỉnh chu kỳ PAO (1M–24M) hoặc ngày khui nắp.
                        </Text>
                      </View>
                      <Pressable
                        onPress={() =>
                          saveShelfAndResyncIfNeeded(
                            shelfItems.filter(
                              (x) => x.profileId !== activeProfile?.id
                            )
                          )
                        }
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            color: "#e11d48",
                            fontWeight: "700",
                          }}
                        >
                          Dọn sạch tủ
                        </Text>
                      </Pressable>
                    </View>

                    {myShelf.map((item) => {
                      const pao =
                        paoEvaluationsMap.get(item.id) || evaluateItemPao(item);
                      const isExpanded = expandedPaoItemId === item.id;
                      const barColor =
                        pao.status === "EXPIRED"
                          ? "#e11d48"
                          : pao.status === "EXPIRING_SOON"
                          ? "#f59e0b"
                          : pao.status === "UNOPENED"
                          ? "#94a3b8"
                          : "#10b981";

                      const badgeBg =
                        pao.status === "EXPIRED"
                          ? "#ffe4e6"
                          : pao.status === "EXPIRING_SOON"
                          ? "#fef3c7"
                          : pao.status === "UNOPENED"
                          ? "#f1f5f9"
                          : "#ecfdf5";

                      const badgeColor =
                        pao.status === "EXPIRED"
                          ? "#9f1239"
                          : pao.status === "EXPIRING_SOON"
                          ? "#92400e"
                          : pao.status === "UNOPENED"
                          ? "#475569"
                          : "#065f46";

                      return (
                        <View key={item.id} style={styles.paoItemCard}>
                          <Pressable
                            onPress={() =>
                              setExpandedPaoItemId(isExpanded ? null : item.id)
                            }
                            style={styles.rowBetween}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={styles.shelfItemTag}>
                                {item.category === "skincare"
                                  ? "🧴 Mỹ phẩm Skincare"
                                  : item.category === "supplement"
                                  ? "💊 Thực phẩm bổ sung"
                                  : "🥣 Thực phẩm / Sữa"}
                              </Text>
                              <Text style={styles.shelfItemName}>
                                {item.name}
                              </Text>
                            </View>

                            <Pressable
                              onPress={() =>
                                saveShelfAndResyncIfNeeded(
                                  shelfItems.filter((x) => x.id !== item.id)
                                )
                              }
                              style={{ padding: 6 }}
                            >
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color="#94a3b8"
                              />
                            </Pressable>
                          </Pressable>

                          {/* Huy hiệu PAO & Thanh đếm ngược thời hạn mở nắp */}
                          <Pressable
                            onPress={() =>
                              setExpandedPaoItemId(isExpanded ? null : item.id)
                            }
                            style={{ gap: 6 }}
                          >
                            <View style={styles.rowBetween}>
                              <View
                                style={[
                                  styles.paoStatusBadge,
                                  { backgroundColor: badgeBg },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.paoStatusBadgeText,
                                    { color: badgeColor },
                                  ]}
                                >
                                  {pao.badgeText}
                                </Text>
                              </View>
                              <Text style={styles.editPaoHint}>
                                {isExpanded ? "Thu gọn ▲" : "Chỉnh PAO ▼"}
                              </Text>
                            </View>

                            {pao.status !== "UNOPENED" && (
                              <View style={styles.paoProgressTrack}>
                                <View
                                  style={[
                                    styles.paoProgressFill,
                                    {
                                      width: `${pao.remainingPercent}%`,
                                      backgroundColor: barColor,
                                    },
                                  ]}
                                />
                              </View>
                            )}
                          </Pressable>

                          {pao.spoilageWarning && (
                            <View
                              style={[
                                styles.spoilageNoteBox,
                                pao.status === "EXPIRED"
                                  ? styles.spoilageDangerBox
                                  : styles.spoilageWarnBox,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.spoilageNoteText,
                                  {
                                    color:
                                      pao.status === "EXPIRED"
                                        ? "#9f1239"
                                        : "#92400e",
                                  },
                                ]}
                              >
                                {pao.spoilageWarning}
                              </Text>
                            </View>
                          )}

                          {/* Khung chỉnh nhanh chu kỳ PAO & Thời điểm khui nắp 1 chạm */}
                          {isExpanded && (
                            <View style={styles.paoEditorPanel}>
                              <Text style={styles.paoEditorLabel}>
                                Ký hiệu chiếc hộp mở nắp trên bao bì (PAO):
                              </Text>
                              <View style={{ flexDirection: "row", gap: 6 }}>
                                {PAO_MONTH_OPTIONS.map((m) => {
                                  const active = pao.paoMonths === m;
                                  return (
                                    <Pressable
                                      key={m}
                                      onPress={() =>
                                        handleUpdateItemPao(item.id, {
                                          paoMonths: m,
                                        })
                                      }
                                      style={[
                                        styles.paoMonthChip,
                                        active && styles.paoMonthChipOn,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.paoMonthChipText,
                                          active && { color: "#ffffff" },
                                        ]}
                                      >
                                        {m}M
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>

                              <Text style={styles.paoEditorLabel}>
                                Cập nhật nhanh ngày mở nắp lọ này:
                              </Text>
                              <View style={styles.chipWrap}>
                                <Pressable
                                  onPress={() =>
                                    handleUpdateItemPao(item.id, {
                                      openedAt: new Date().toISOString(),
                                    })
                                  }
                                  style={styles.openDateQuickBtn}
                                >
                                  <Text style={styles.openDateQuickText}>
                                    ✨ Mới khui hôm nay
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    handleUpdateItemPao(item.id, {
                                      openedAt: shiftDaysAgoIso(60),
                                    })
                                  }
                                  style={styles.openDateQuickBtn}
                                >
                                  <Text style={styles.openDateQuickText}>
                                    Đã mở ~2 tháng
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    handleUpdateItemPao(item.id, {
                                      openedAt: shiftDaysAgoIso(120),
                                    })
                                  }
                                  style={styles.openDateQuickBtn}
                                >
                                  <Text style={styles.openDateQuickText}>
                                    Đã mở ~4 tháng
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    handleUpdateItemPao(item.id, {
                                      openedAt: shiftDaysAgoIso(200),
                                    })
                                  }
                                  style={styles.openDateQuickBtn}
                                >
                                  <Text style={styles.openDateQuickText}>
                                    Đã mở ~7 tháng
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    handleUpdateItemPao(item.id, {
                                      openedAt: undefined,
                                    })
                                  }
                                  style={styles.openDateQuickBtn}
                                >
                                  <Text style={styles.openDateQuickText}>
                                    📦 Chưa khui nắp
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>

                  {/* 4. LỊCH SKINCARE SÁNG / TỐI & CHẴN / LẺ TOÀN TUẦN */}
                  {myShelf.some((x) => x.category === "skincare") && (
                    <View style={styles.card}>
                      <Text style={styles.sectionHeaderTitle}>
                        ✨ Lịch Skincare Toàn Tuần (Đã Tách Xung Đột)
                      </Text>

                      {skincarePlan.resolvedConflicts.map((msg, i) => (
                        <View key={i} style={styles.resolvedBanner}>
                          <Text style={styles.resolvedBannerText}>{msg}</Text>
                        </View>
                      ))}

                      {skincarePlan.safetyTips.map((tip, i) => (
                        <View key={i} style={styles.warnBanner}>
                          <Text style={styles.warnBannerText}>{tip}</Text>
                        </View>
                      ))}

                      <RoutineBlock
                        title="🌅 BUỔI SÁNG (Bảo vệ & Chống oxy hóa)"
                        accent="#0284c7"
                        steps={skincarePlan.morningSteps}
                      />
                      <RoutineBlock
                        title="🌙 TỐI NGÀY CHẴN (Thứ 2 • Thứ 4 • Thứ 6)"
                        accent="#4f46e5"
                        steps={skincarePlan.evenNightSteps}
                      />
                      <RoutineBlock
                        title="🌙 TỐI NGÀY LẺ (Thứ 3 • Thứ 5 • Thứ 7)"
                        accent="#7c3aed"
                        steps={skincarePlan.oddNightSteps}
                      />
                      <RoutineBlock
                        title="🌿 TỐI CHỦ NHẬT (Đêm Nghỉ Phục Hồi Da)"
                        accent="#059669"
                        steps={skincarePlan.sundayRecoverySteps}
                      />
                    </View>
                  )}

                  {/* 5. LỊCH UỐNG THỰC PHẨM BỔ SUNG TRONG NGÀY */}
                  {myShelf.some((x) => x.category === "supplement") && (
                    <View style={styles.card}>
                      <Text style={styles.sectionHeaderTitle}>
                        💊 Lịch Chia Khung Giờ Uống Vitamin & Khoáng Chất
                      </Text>

                      {supplementPlan.absorptionWarnings.map((w, i) => (
                        <View key={i} style={styles.warnBanner}>
                          <Text style={styles.warnBannerText}>{w}</Text>
                        </View>
                      ))}

                      {supplementPlan.slots.map((slot) => (
                        <RoutineBlock
                          key={slot.slotKey}
                          title={slot.timeLabel}
                          accent="#059669"
                          steps={slot.items}
                        />
                      ))}
                    </View>
                  )}
                </>
              )}
            </>
          ) : section === "meds" && activeProfile ? (
            <MedicationGuardSection
              activeProfile={activeProfile}
              allMedications={medications}
              myShelfItems={myShelf}
              hasApiKey={hasApiKey}
              apiKey={apiKey}
              proxyUrl={proxyUrl}
              model={model}
              onSaveMedications={onSaveMedications}
              onOpenApiSettings={onOpenApiSettings}
            />
          ) : (
            /* ================= PHÂN MỤC: NHẬT KÝ TRUY TÌM THỦ PHẠM ẨN 48H ================= */
            <>
              <View style={styles.card}>
                <Text style={styles.tagGreen}>REACTION DETECTIVE • 48 GIỜ</Text>
                <Text style={styles.cardTitle}>
                  Nhật Ký Truy Tìm &ldquo;Thủ Phạm Ẩn&rdquo;
                </Text>
                <Text style={styles.subHint}>
                  Khi bị nổi mề đay, lên mụn ẩn hoặc đầy bụng, hãy tích chọn các món đã ăn/bôi trong 48h qua — hệ thống sẽ tìm giao điểm thành phần lặp lại để bắt đúng chất tình nghi!
                </Text>

                {/* Bước 1: Triệu chứng */}
                <Text style={styles.subSectionLabel}>
                  1. Triệu chứng bạn vừa gặp phải:
                </Text>
                <View style={styles.chipWrap}>
                  {COMMON_REACTION_SYMPTOMS.map((sym) => {
                    const on = selectedSymptoms.includes(sym);
                    return (
                      <Pressable
                        key={sym}
                        onPress={() => toggleSymptom(sym)}
                        style={[styles.symChip, on && styles.symChipOn]}
                      >
                        <Text
                          style={[
                            styles.symChipText,
                            on && { color: "#ffffff" },
                          ]}
                        >
                          {sym}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Bước 2: Tích chọn món trong 48h */}
                <Text style={styles.subSectionLabel}>
                  2. Tích chọn các món đã dùng trong 48 giờ qua (chọn &ge; 2 món):
                </Text>

                {selectable48hPool.length === 0 ? (
                  <Text style={styles.subHint}>
                    Hiện chưa có sản phẩm nào trong Tủ Đồ hoặc Lịch Sử Quét. Bạn có thể bấm nút &ldquo;Chạy thử ca điều tra mẫu&rdquo; bên dưới để trải nghiệm ngay!
                  </Text>
                ) : (
                  <View style={{ gap: 7 }}>
                    {selectable48hPool.slice(0, 12).map((prod) => {
                      const checked = selectedProductKeys.includes(prod.key);
                      return (
                        <Pressable
                          key={prod.key}
                          onPress={() => toggleProductKey(prod.key)}
                          style={[
                            styles.prodCheckRow,
                            checked && styles.prodCheckRowOn,
                          ]}
                        >
                          <Ionicons
                            name={checked ? "checkbox" : "square-outline"}
                            size={20}
                            color={checked ? "#059669" : "#94a3b8"}
                          />
                          <Text
                            numberOfLines={1}
                            style={styles.prodCheckName}
                          >
                            {prod.name}
                          </Text>
                          <View style={styles.sourceMiniBadge}>
                            <Text style={styles.sourceMiniText}>
                              {prod.sourceBadge}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <View style={{ gap: 8, marginTop: 4 }}>
                  <Pressable
                    onPress={handleRunDetectiveAnalysis}
                    style={styles.detectiveRunBtn}
                  >
                    <Ionicons name="search" size={18} color="#ffffff" />
                    <Text style={styles.detectiveRunBtnText}>
                      Khoanh Vùng Thủ Phạm Ẩn Ngay ({selectedProductKeys.length} món)
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleRunSampleDetectiveCase}
                    style={styles.sampleDetectiveBtn}
                  >
                    <Ionicons name="flask-outline" size={16} color="#4338ca" />
                    <Text style={styles.sampleDetectiveText}>
                      Chạy thử ca mẫu: Bôi 3 món mỹ phẩm mới bị lên mụn ẩn & ngứa
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Kết quả khoanh vùng Thủ phạm tình nghi */}
              {inspectedLog && (
                <View style={styles.suspectResultCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.suspectCardTitle}>
                      🎯 Kết Quả Khoanh Vùng Chất Tình Nghi
                    </Text>
                    <Text style={styles.logCountSub}>
                      {inspectedLog.consumedProducts.length} sản phẩm đối chiếu
                    </Text>
                  </View>

                  <Text style={styles.symptomSummaryLine}>
                    Triệu chứng: {inspectedLog.symptoms.join(" • ")}
                  </Text>

                  {suspects.length === 0 ? (
                    <Text style={styles.subHint}>
                      Chưa phát hiện thành phần giao nhau rõ rệt giữa các sản phẩm này (đã loại trừ nước tinh khiết & chất nền trơ).
                    </Text>
                  ) : (
                    <View style={{ gap: 10 }}>
                      {suspects.map((sus) => (
                        <View
                          key={sus.ingredientName}
                          style={styles.suspectItemBox}
                        >
                          <View style={styles.rowBetween}>
                            <Text style={styles.suspectName}>
                              {sus.ingredientName}
                            </Text>
                            <View style={styles.scoreBadge}>
                              <Text style={styles.scoreBadgeText}>
                                Nghi vấn {sus.suspicionScore}%
                              </Text>
                            </View>
                          </View>

                          <Text style={styles.suspectFreqText}>
                            📌 Xuất hiện lặp lại ở{" "}
                            <Text style={{ fontWeight: "800" }}>
                              {sus.matchedProductsCount}/
                              {sus.totalProductsChecked}
                            </Text>{" "}
                            sản phẩm trong 48h qua
                            {sus.occurrenceAcrossLogs > 1
                              ? ` (lặp lại ${sus.occurrenceAcrossLogs} đợt kích ứng)`
                              : ""}
                          </Text>

                          <Text style={styles.suspectRiskNote}>
                            → {sus.knownRiskNote}
                          </Text>

                          {sus.alreadyInProfileAllergies ? (
                            <View style={styles.alreadyAddedPill}>
                              <Ionicons
                                name="checkmark-circle"
                                size={15}
                                color="#059669"
                              />
                              <Text style={styles.alreadyAddedText}>
                                Đã nằm trong danh sách Dị ứng của{" "}
                                {activeProfile?.name}
                              </Text>
                            </View>
                          ) : (
                            <Pressable
                              onPress={() => {
                                if (!activeProfile) return;
                                Haptics.notificationAsync(
                                  Haptics.NotificationFeedbackType.Success
                                ).catch(() => {});
                                onAddAllergyToProfile(
                                  activeProfile.id,
                                  sus.ingredientName
                                );
                              }}
                              style={styles.addSuspectBtn}
                            >
                              <Ionicons
                                name="shield-outline"
                                size={15}
                                color="#ffffff"
                              />
                              <Text style={styles.addSuspectBtnText}>
                                + Đưa vào Hồ sơ Dị ứng để lần sau báo ĐỎ
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Modal thêm sản phẩm mới vào Tủ Đồ (Tích hợp PAO & Ngày mở nắp) */}
      <Modal
        visible={addModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: "#f8fafc" }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setAddModalOpen(false)}>
              <Text style={{ color: "#64748b", fontWeight: "700" }}>Hủy</Text>
            </Pressable>
            <Text style={{ fontSize: 15.5, fontWeight: "800" }}>
              Thêm Sản Phẩm Vào Tủ Đồ
            </Text>
            <Pressable onPress={handleAddManualShelfItem}>
              <Text style={{ color: "#059669", fontWeight: "800" }}>Lưu</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 16, gap: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.subSectionLabel}>Nhóm sản phẩm:</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(
                [
                  { k: "skincare", l: "🧴 Skincare" },
                  { k: "supplement", l: "💊 Vitamin / TPCN" },
                  { k: "food_daily", l: "🥣 Thực phẩm / Sữa" },
                ] as Array<{ k: ShelfCategory; l: string }>
              ).map((opt) => (
                <Pressable
                  key={opt.k}
                  onPress={() => setNewCategory(opt.k)}
                  style={[
                    styles.catPickBtn,
                    newCategory === opt.k && styles.catPickBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.catPickText,
                      newCategory === opt.k && { color: "#ffffff" },
                    ]}
                  >
                    {opt.l}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.subSectionLabel}>Tên sản phẩm:</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="VD: Serum Vitamin C 15%, Viên Sắt Hữu Cơ..."
              placeholderTextColor="#94a3b8"
              style={styles.textInput}
            />

            <Text style={styles.subSectionLabel}>
              Thành phần / Hoạt chất chính (cách nhau dấu phẩy):
            </Text>
            <TextInput
              value={newIngredients}
              onChangeText={setNewIngredients}
              placeholder="VD: L-Ascorbic Acid, Tocopherol (hoặc Iron 28mg, Vitamin C)..."
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
              style={[styles.textInput, { minHeight: 90 }]}
            />

            <Text style={styles.subSectionLabel}>
              Hạn dùng sau mở nắp — PAO (tự gợi ý theo hoạt chất):
            </Text>
            <View style={{ flexDirection: "row", gap: 7 }}>
              {PAO_MONTH_OPTIONS.map((m) => {
                const on = newPaoMonths === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setNewPaoMonths(m)}
                    style={[styles.paoMonthChip, on && styles.paoMonthChipOn]}
                  >
                    <Text
                      style={[
                        styles.paoMonthChipText,
                        on && { color: "#ffffff" },
                      ]}
                    >
                      {m}M
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.subSectionLabel}>Tình trạng khui nắp:</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(
                [
                  { k: "today", l: "✨ Mới khui hôm nay" },
                  { k: "60d", l: "Đã mở ~2 tháng" },
                  { k: "unopened", l: "📦 Chưa khui" },
                ] as const
              ).map((opt) => (
                <Pressable
                  key={opt.k}
                  onPress={() => setNewOpenedPreset(opt.k)}
                  style={[
                    styles.catPickBtn,
                    newOpenedPreset === opt.k && styles.catPickBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.catPickText,
                      newOpenedPreset === opt.k && { color: "#ffffff" },
                    ]}
                  >
                    {opt.l}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function RoutineBlock({
  title,
  accent,
  steps,
}: {
  title: string;
  accent: string;
  steps: Array<{ itemId: string; name: string; roleNote: string }>;
}) {
  if (steps.length === 0) return null;
  return (
    <View style={styles.routineSlotBox}>
      <Text style={[styles.routineSlotTitle, { color: accent }]}>{title}</Text>
      {steps.map((st, idx) => (
        <View key={`${st.itemId}-${idx}`} style={styles.routineStepRow}>
          <View style={[styles.stepIndexBadge, { backgroundColor: accent }]}>
            <Text style={styles.stepIndexText}>{idx + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepProductName}>{st.name}</Text>
            <Text style={styles.stepRoleNote}>{st.roleNote}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  topSegmentWrap: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
  },
  segBtnActive: {
    backgroundColor: "#059669",
  },
  segText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#475569",
  },
  segTextActive: {
    color: "#ffffff",
    fontWeight: "800",
  },
  container: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  memberPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  memberPillOn: {
    backgroundColor: "#0f172a",
    borderColor: "#0f172a",
  },
  memberPillText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 11,
  },
  todayCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    gap: 11,
  },
  todayBadge: {
    fontSize: 10,
    fontWeight: "900",
    color: "#059669",
    letterSpacing: 0.4,
  },
  progressCounterPill: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  progressCounterText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#065f46",
  },
  progressTrack: {
    height: 7,
    backgroundColor: "#e2e8f0",
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#10b981",
    borderRadius: 999,
  },
  todayTaskBox: {
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 7,
  },
  todayTaskBoxDone: {
    backgroundColor: "#f0fdf4",
    borderColor: "#bbf7d0",
  },
  todayTaskTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  todayTaskTitleDone: {
    color: "#047857",
    textDecorationLine: "line-through",
  },
  todayTaskSub: {
    fontSize: 11,
    color: "#64748b",
  },
  clockPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ccfbf1",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  clockPillText: {
    fontSize: 11,
    fontWeight: "900",
    color: "#0f766e",
  },
  todaySubItemsList: {
    paddingLeft: 28,
    gap: 4,
  },
  todaySubItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  todayBullet: {
    color: "#64748b",
    fontWeight: "800",
    fontSize: 12,
  },
  todaySubItemName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  todayExpiredWarn: {
    fontSize: 11,
    fontWeight: "800",
    color: "#be123c",
  },
  todaySoonWarn: {
    fontSize: 11,
    fontWeight: "700",
    color: "#b45309",
  },
  reminderCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#c7d2fe",
    gap: 11,
  },
  reminderTag: {
    fontSize: 10,
    fontWeight: "900",
    color: "#4338ca",
    letterSpacing: 0.4,
  },
  timePresetSection: {
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  timePresetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  timePresetLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#334155",
  },
  timeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  timeChipActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  timeChipText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#334155",
  },
  syncedStatusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    padding: 10,
    borderRadius: 12,
  },
  syncedStatusText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "700",
    color: "#065f46",
  },
  testPingBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingVertical: 10,
    borderRadius: 13,
  },
  testPingText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#3730a3",
  },
  paoTopAlertCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  paoTopAlertDanger: {
    backgroundColor: "#fff1f2",
    borderColor: "#fda4af",
  },
  paoTopAlertWarn: {
    backgroundColor: "#fffbeb",
    borderColor: "#fcd34d",
  },
  paoTopAlertTitle: {
    fontSize: 13,
    fontWeight: "900",
  },
  paoTopAlertSub: {
    fontSize: 11.5,
    color: "#475569",
    marginTop: 2,
    lineHeight: 16,
  },
  paoItemCard: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 11,
    gap: 8,
  },
  paoStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  paoStatusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  editPaoHint: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6366f1",
  },
  paoProgressTrack: {
    height: 5,
    backgroundColor: "#f1f5f9",
    borderRadius: 999,
    overflow: "hidden",
  },
  paoProgressFill: {
    height: "100%",
    borderRadius: 999,
  },
  spoilageNoteBox: {
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  spoilageDangerBox: {
    backgroundColor: "#fff1f2",
    borderColor: "#fecdd3",
  },
  spoilageWarnBox: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  spoilageNoteText: {
    fontSize: 11.5,
    fontWeight: "700",
    lineHeight: 16,
  },
  paoEditorPanel: {
    backgroundColor: "#f8fafc",
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  paoEditorLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#334155",
  },
  paoMonthChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },
  paoMonthChipOn: {
    backgroundColor: "#0f172a",
    borderColor: "#0f172a",
  },
  paoMonthChipText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#334155",
  },
  openDateQuickBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  openDateQuickText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#334155",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tagGreen: {
    fontSize: 10,
    fontWeight: "900",
    color: "#059669",
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: "900",
    color: "#0f172a",
    marginTop: 2,
  },
  subHint: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 17,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "800",
  },
  sampleButtonsRow: {
    gap: 7,
  },
  sampleOutlineBtn: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  sampleOutlineText: {
    color: "#065f46",
    fontSize: 12,
    fontWeight: "800",
  },
  emptyBox: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 26,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
  },
  emptyDesc: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  sectionHeaderTitle: {
    fontSize: 14.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  resolvedBanner: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 13,
    padding: 10,
  },
  resolvedBannerText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#065f46",
    lineHeight: 17,
  },
  warnBanner: {
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 13,
    padding: 10,
  },
  warnBannerText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#92400e",
    lineHeight: 17,
  },
  routineSlotBox: {
    backgroundColor: "#f8fafc",
    borderRadius: 15,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 9,
  },
  routineSlotTitle: {
    fontSize: 12.5,
    fontWeight: "900",
  },
  routineStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  stepIndexBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepIndexText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "900",
  },
  stepProductName: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
  },
  stepRoleNote: {
    fontSize: 11.5,
    color: "#64748b",
    lineHeight: 16,
  },
  shelfItemTag: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#059669",
  },
  shelfItemName: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  // Detective Styles
  subSectionLabel: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  symChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  symChipOn: {
    backgroundColor: "#e11d48",
    borderColor: "#e11d48",
  },
  symChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#334155",
  },
  prodCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  prodCheckRowOn: {
    borderColor: "#059669",
    backgroundColor: "#ecfdf5",
  },
  prodCheckName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  sourceMiniBadge: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  sourceMiniText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748b",
  },
  detectiveRunBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#0f172a",
    paddingVertical: 14,
    borderRadius: 15,
  },
  detectiveRunBtnText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "800",
  },
  sampleDetectiveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingVertical: 11,
    borderRadius: 14,
  },
  sampleDetectiveText: {
    color: "#3730a3",
    fontSize: 12,
    fontWeight: "800",
  },
  suspectResultCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#fda4af",
    gap: 10,
  },
  suspectCardTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: "#881337",
  },
  logCountSub: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
  },
  symptomSummaryLine: {
    fontSize: 12,
    fontWeight: "700",
    color: "#be123c",
  },
  suspectItemBox: {
    backgroundColor: "#fff1f2",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "#fecdd3",
    gap: 6,
  },
  suspectName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "900",
    color: "#881337",
  },
  scoreBadge: {
    backgroundColor: "#e11d48",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  scoreBadgeText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "900",
  },
  suspectFreqText: {
    fontSize: 12,
    color: "#9f1239",
  },
  suspectRiskNote: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 17,
  },
  addSuspectBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#be123c",
    paddingVertical: 10,
    borderRadius: 11,
    marginTop: 3,
  },
  addSuspectBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  alreadyAddedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingTop: 3,
  },
  alreadyAddedText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#059669",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  catPickBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },
  catPickBtnOn: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  catPickText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#334155",
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 13,
    padding: 12,
    fontSize: 13.5,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
});
