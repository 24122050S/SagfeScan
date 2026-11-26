import {
  PaoEvaluation,
  PaoMonthsOption,
  RoutineSlotItem,
  ShelfCategory,
  ShelfItem,
  ShelfReminderSettings,
  SkincareRoutinePlan,
  SupplementSchedulePlan,
  TodayActionTask,
} from "../types/safescan";

export const PAO_MONTH_OPTIONS: PaoMonthsOption[] = [1, 3, 6, 12, 24];

export const DEFAULT_REMINDER_SETTINGS: ShelfReminderSettings = {
  enabled: false,
  morningSkincareHour: 7,
  morningSkincareMinute: 30,
  nightSkincareHour: 21,
  nightSkincareMinute: 30,
  supplementRemindersEnabled: true,
  paoExpiryAlertsEnabled: true,
};

export type NotificationBlueprintTrigger =
  | {
      kind: "daily";
      hour: number;
      minute: number;
    }
  | {
      kind: "weekly";
      /** Chuẩn Expo Notifications: 1 = Chủ Nhật, 2 = Thứ Hai ... 7 = Thứ Bảy */
      weekday: number;
      hour: number;
      minute: number;
    }
  | {
      kind: "date";
      fireDateIso: string;
    };

export interface NotificationBlueprint {
  id: string;
  title: string;
  body: string;
  trigger: NotificationBlueprintTrigger;
}

/**
 * Tự động gợi ý Hạn mở nắp (PAO) chuẩn theo đặc tính oxy hóa / nhiễm khuẩn của sản phẩm.
 */
export function inferDefaultPaoMonths(
  name: string,
  category: ShelfCategory,
  ingredientsText = ""
): PaoMonthsOption {
  const text = `${name} ${ingredientsText}`.toLowerCase();

  // Sữa bột mở lon, sữa hạt tươi mở hộp, men vi sinh dạng giọt -> chỉ nên dùng trong 1 tháng (30 ngày)
  if (
    category === "food_daily" ||
    text.includes("sữa bột") ||
    text.includes("sữa công thức") ||
    text.includes("men vi sinh nhỏ giọt") ||
    text.includes("nhỏ mắt")
  ) {
    return 1;
  }

  // Vitamin C dạng L-Ascorbic Acid rất nhanh oxy hóa ngả nâu sau khi khui nắp -> khuyến nghị 3 tháng (3M)
  if (
    text.includes("l-ascorbic") ||
    (text.includes("vitamin c") && text.includes("serum"))
  ) {
    return 3;
  }

  // Hoạt chất đặc trị nhạy sáng / dễ bay hơi hoặc giảm hoạt tính (Retinol, Tretinoin, AHA, BHA, BPO) -> 6 tháng (6M)
  if (
    text.includes("retinol") ||
    text.includes("tretinoin") ||
    text.includes("retinal") ||
    text.includes("adapalene") ||
    text.includes("salicylic") ||
    text.includes("bha") ||
    text.includes("glycolic") ||
    text.includes("aha") ||
    text.includes("benzoyl peroxide") ||
    text.includes("kem mắt")
  ) {
    return 6;
  }

  // Thực phẩm bổ sung viên uống, sữa rửa mặt, kem dưỡng B5, kem chống nắng -> tiêu chuẩn 12 tháng (12M)
  return 12;
}

function addMonthsExactDays(openedDate: Date, months: PaoMonthsOption): Date {
  const result = new Date(openedDate.getTime());
  result.setTime(result.getTime() + months * 30 * 24 * 60 * 60 * 1000);
  return result;
}

function buildSpoilageExplanation(item: ShelfItem, isExpired: boolean): string {
  const text = `${item.name} ${item.ingredientsText}`.toLowerCase();
  if (text.includes("vitamin c") || text.includes("ascorbic")) {
    return isExpired
      ? "Serum Vitamin C quá hạn mở nắp rất dễ bị oxy hóa thành Dehydroascorbic Acid (ngả vàng đậm/nâu), mất tác dụng sáng da và dễ gây kích ứng, lên mụn!"
      : "Kiểm tra màu serum: nếu Vitamin C đã chuyển sang màu nâu sẫm hoặc có mùi lạ thì nên ngưng sớm dù chưa hết ngày.";
  }
  if (text.includes("chống nắng") || text.includes("spf") || text.includes("sun")) {
    return isExpired
      ? "Kem chống nắng quá hạn mở nắp dễ bị tách lớp dầu – nước làm suy giảm mạnh chỉ số bảo vệ UV, dễ gây bắt nắng và bít tắc lỗ chân lông!"
      : "Kem chống nắng sắp hết hạn mở nắp — hãy lắc đều và kiểm tra xem chất kem có bị tách nước không nhé.";
  }
  if (text.includes("retinol") || text.includes("tretinoin")) {
    return isExpired
      ? "Retinoid quá hạn mở nắp bị phân hủy bởi oxy khiến hiệu quả giảm và tăng nguy cơ kích ứng đỏ rát màng da!"
      : "Bảo quản lọ Retinol nơi mát, vặn chặt nắp ngay sau khi lấy kem.";
  }
  if (item.category === "food_daily" || text.includes("sữa")) {
    return isExpired
      ? "Thực phẩm / Sữa mở nắp quá hạn rất dễ hút ẩm và nhiễm vi sinh vật gây đau bụng, rối loạn tiêu hóa — tuyệt đối không tiếc dùng cố!"
      : "Đậy kín nắp hộp nơi khô thoáng và tranh thủ dùng hết trước ngày hết hạn mở nắp.";
  }
  if (item.category === "supplement") {
    return isExpired
      ? "Viên uống mở nắp quá lâu dễ bị ẩm mốc, oxy hóa dầu cá hoặc giảm hàm lượng hoạt chất — nên thay lọ mới!"
      : "Giữ gói hút ẩm trong lọ Vitamin và đậy chặt nắp sau mỗi lần lấy viên.";
  }
  return isExpired
    ? "Sản phẩm đã vượt quá thời gian an toàn sau khi mở nắp (PAO), hệ bảo quản suy giảm dễ nhiễm khuẩn — nên ngưng dùng!"
    : "Sản phẩm sắp chạm mốc hết hạn mở nắp (PAO), bạn lưu ý theo dõi mùi và kết cấu sản phẩm nhé.";
}

/**
 * Đánh giá trạng thái Hạn mở nắp (PAO) theo thời gian thực cho 1 sản phẩm trong Tủ Đồ.
 */
export function evaluateItemPao(
  item: ShelfItem,
  now: Date = new Date()
): PaoEvaluation {
  const paoMonths: PaoMonthsOption =
    item.paoMonths ||
    inferDefaultPaoMonths(item.name, item.category, item.ingredientsText);

  if (!item.openedAt) {
    return {
      status: "UNOPENED",
      paoMonths,
      daysRemaining: null,
      remainingPercent: 100,
      badgeText: `Chưa khui nắp • PAO ${paoMonths}M`,
    };
  }

  const openedDate = new Date(item.openedAt);
  if (Number.isNaN(openedDate.getTime())) {
    return {
      status: "UNOPENED",
      paoMonths,
      daysRemaining: null,
      remainingPercent: 100,
      badgeText: `Chưa rõ ngày khui • PAO ${paoMonths}M`,
    };
  }

  const totalDays = paoMonths * 30;
  const expiresDate = addMonthsExactDays(openedDate, paoMonths);
  const diffMs = expiresDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  const rawPercent = Math.round((daysRemaining / totalDays) * 100);
  const remainingPercent = Math.max(0, Math.min(100, rawPercent));

  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    return {
      status: "EXPIRED",
      paoMonths,
      openedAt: openedDate.toISOString(),
      expiresAt: expiresDate.toISOString(),
      daysRemaining,
      remainingPercent: 0,
      badgeText: `⛔ Quá hạn mở nắp ${overdueDays} ngày (${paoMonths}M)`,
      spoilageWarning: buildSpoilageExplanation(item, true),
    };
  }

  if (daysRemaining <= 14) {
    return {
      status: "EXPIRING_SOON",
      paoMonths,
      openedAt: openedDate.toISOString(),
      expiresAt: expiresDate.toISOString(),
      daysRemaining,
      remainingPercent: Math.max(6, remainingPercent),
      badgeText:
        daysRemaining === 0
          ? `⚠️ Hết hạn mở nắp hôm nay (${paoMonths}M)`
          : `⚠️ Sắp hết hạn mở nắp: còn ${daysRemaining} ngày (${paoMonths}M)`,
      spoilageWarning: buildSpoilageExplanation(item, false),
    };
  }

  return {
    status: "FRESH",
    paoMonths,
    openedAt: openedDate.toISOString(),
    expiresAt: expiresDate.toISOString(),
    daysRemaining,
    remainingPercent,
    badgeText: `🟢 Còn ${daysRemaining} ngày • PAO ${paoMonths}M`,
  };
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Sinh danh sách "Việc Cần Làm Hôm Nay" (Today's Smart Checklist) tự động theo đúng Thứ trong tuần!
 * - Thứ 2, 4, 6 (getDay() = 1, 3, 5) -> Lịch Tối Ngày Chẵn (Retinoid)
 * - Thứ 3, 5, 7 (getDay() = 2, 4, 6) -> Lịch Tối Ngày Lẻ (AHA/BHA/BPO)
 * - Chủ Nhật (getDay() = 0) -> Đêm Nghỉ Phục Hồi Màng Da (Skin Cycling)
 */
export function buildTodayActionChecklist({
  shelfItems,
  skincarePlan,
  supplementPlan,
  completedTaskIds = [],
  reminderSettings = DEFAULT_REMINDER_SETTINGS,
  now = new Date(),
}: {
  shelfItems: ShelfItem[];
  skincarePlan: SkincareRoutinePlan;
  supplementPlan: SupplementSchedulePlan;
  completedTaskIds?: string[];
  reminderSettings?: ShelfReminderSettings;
  now?: Date;
}): {
  dayModeLabel: string;
  tasks: TodayActionTask[];
} {
  const paoMap = new Map<string, PaoEvaluation>();
  for (const item of shelfItems) {
    paoMap.set(item.id, evaluateItemPao(item, now));
  }

  const mapStepsWithPao = (steps: RoutineSlotItem[]) =>
    steps.map((st) => {
      const pao = paoMap.get(st.itemId);
      return {
        itemId: st.itemId,
        name: st.name,
        roleNote: st.roleNote,
        isExpiredPao: pao?.status === "EXPIRED",
        isExpiringSoonPao: pao?.status === "EXPIRING_SOON",
      };
    });

  const jsDay = now.getDay(); // 0 = CN, 1 = T2, 2 = T3, 3 = T4, 4 = T5, 5 = T6, 6 = T7
  let nightSteps: RoutineSlotItem[] = [];
  let nightTitle = "";
  let dayModeLabel = "";

  if (jsDay === 0) {
    nightSteps = skincarePlan.sundayRecoverySteps;
    nightTitle = "🌿 Skincare Tối Chủ Nhật (Đêm Nghỉ Phục Hồi)";
    dayModeLabel = "Chủ Nhật • Đêm phục hồi màng da";
  } else if (jsDay === 1 || jsDay === 3 || jsDay === 5) {
    nightSteps =
      skincarePlan.evenNightSteps.length > 0
        ? skincarePlan.evenNightSteps
        : skincarePlan.sundayRecoverySteps;
    const dayName = jsDay === 1 ? "Thứ 2" : jsDay === 3 ? "Thứ 4" : "Thứ 6";
    nightTitle = `🌙 Skincare Tối ${dayName} (Lịch Chẵn • Retinoid)`;
    dayModeLabel = `${dayName} • Lịch Tối Chẵn`;
  } else {
    nightSteps =
      skincarePlan.oddNightSteps.length > 0
        ? skincarePlan.oddNightSteps
        : skincarePlan.sundayRecoverySteps;
    const dayName = jsDay === 2 ? "Thứ 3" : jsDay === 4 ? "Thứ 5" : "Thứ 7";
    nightTitle = `🌙 Skincare Tối ${dayName} (Lịch Lẻ • Tẩy da chết / Dưỡng)`;
    dayModeLabel = `${dayName} • Lịch Tối Lẻ`;
  }

  const rawTasks: Array<{
    sortMinutes: number;
    task: Omit<TodayActionTask, "completed">;
  }> = [];

  // 1. Các cữ uống Thực phẩm bổ sung trong ngày
  const suppTimeMap: Record<
    SupplementSchedulePlan["slots"][number]["slotKey"],
    { hour: number; minute: number; shortTitle: string }
  > = {
    early_morning: {
      hour: 7,
      minute: 15,
      shortTitle: "💊 Cữ Sáng Sớm (Trước ăn 30 phút)",
    },
    after_breakfast: {
      hour: 8,
      minute: 30,
      shortTitle: "💊 Cữ Sau Ăn Sáng No",
    },
    after_lunch: {
      hour: 12,
      minute: 30,
      shortTitle: "💊 Cữ Sau Bữa Trưa",
    },
    evening: {
      hour: 19,
      minute: 30,
      shortTitle: "💊 Cữ Sau Ăn Tối",
    },
  };

  for (const slot of supplementPlan.slots) {
    if (slot.items.length === 0) continue;
    const timing = suppTimeMap[slot.slotKey];
    rawTasks.push({
      sortMinutes: timing.hour * 60 + timing.minute,
      task: {
        taskId: `supp_${slot.slotKey}`,
        timeBadge: `${pad2(timing.hour)}:${pad2(timing.minute)}`,
        title: timing.shortTitle,
        subtitle: slot.subtitle,
        category: "supplement",
        items: mapStepsWithPao(slot.items),
      },
    });
  }

  // 2. Cữ Skincare Buổi Sáng
  if (skincarePlan.morningSteps.length > 0) {
    const h = reminderSettings.morningSkincareHour;
    const m = reminderSettings.morningSkincareMinute;
    rawTasks.push({
      sortMinutes: h * 60 + m,
      task: {
        taskId: "skincare_morning",
        timeBadge: `${pad2(h)}:${pad2(m)}`,
        title: "🌅 Skincare Buổi Sáng (Bảo vệ & Chống oxy hóa)",
        subtitle: `${skincarePlan.morningSteps.length} bước dưỡng & chống nắng`,
        category: "skincare",
        items: mapStepsWithPao(skincarePlan.morningSteps),
      },
    });
  }

  // 3. Cữ Skincare Buổi Tối (tự khớp đúng Thứ hôm nay!)
  if (nightSteps.length > 0) {
    const h = reminderSettings.nightSkincareHour;
    const m = reminderSettings.nightSkincareMinute;
    rawTasks.push({
      sortMinutes: h * 60 + m,
      task: {
        taskId: "skincare_night_today",
        timeBadge: `${pad2(h)}:${pad2(m)}`,
        title: nightTitle,
        subtitle: `${nightSteps.length} bước theo lịch phân tách xung đột`,
        category: "skincare",
        items: mapStepsWithPao(nightSteps),
      },
    });
  }

  rawTasks.sort((a, b) => a.sortMinutes - b.sortMinutes);

  const completedSet = new Set(completedTaskIds);
  return {
    dayModeLabel,
    tasks: rawTasks.map(({ task }) => ({
      ...task,
      completed: completedSet.has(task.taskId),
    })),
  };
}

/**
 * Tạo danh sách kịch bản Thông Báo Cục Bộ (Notification Blueprints) để đặt hẹn trên điện thoại:
 * - Tự động loại trừ sản phẩm đã hết hạn mở nắp (PAO EXPIRED) khỏi lời nhắc uống/bôi!
 * - Lập lịch DAILY cho Vitamin & Skincare sáng, WEEKLY (T2-4-6 vs T3-5-7 vs CN) cho Skincare tối,
 *   và DATE (trước 7 ngày + đúng ngày hết hạn) cho cảnh báo PAO!
 */
export function buildShelfNotificationBlueprints({
  profileName,
  shelfItems,
  skincarePlan,
  supplementPlan,
  settings = DEFAULT_REMINDER_SETTINGS,
  now = new Date(),
}: {
  profileName: string;
  shelfItems: ShelfItem[];
  skincarePlan: SkincareRoutinePlan;
  supplementPlan: SupplementSchedulePlan;
  settings?: ShelfReminderSettings;
  now?: Date;
}): NotificationBlueprint[] {
  if (!settings.enabled || shelfItems.length === 0) {
    return [];
  }

  const paoById = new Map<string, PaoEvaluation>();
  for (const item of shelfItems) {
    paoById.set(item.id, evaluateItemPao(item, now));
  }

  const activeNames = (steps: RoutineSlotItem[]) =>
    steps
      .filter((s) => paoById.get(s.itemId)?.status !== "EXPIRED")
      .map((s) => s.name);

  const blueprints: NotificationBlueprint[] = [];

  // 1. Nhắc Skincare Buổi Sáng (DAILY)
  const morningNames = activeNames(skincarePlan.morningSteps);
  if (morningNames.length > 0) {
    blueprints.push({
      id: "notif_skincare_morning",
      title: `🌅 Đến giờ Skincare Sáng (${profileName})`,
      body: `Thứ tự bôi: ${morningNames.join(" → ")}. Đừng quên kem chống nắng nhé!`,
      trigger: {
        kind: "daily",
        hour: settings.morningSkincareHour,
        minute: settings.morningSkincareMinute,
      },
    });
  }

  // 2. Nhắc Skincare Tối phân tách Chẵn / Lẻ / Chủ Nhật (WEEKLY: 1=CN, 2=T2, 3=T3, 4=T4, 5=T5, 6=T6, 7=T7)
  const evenNames = activeNames(skincarePlan.evenNightSteps);
  const oddNames = activeNames(skincarePlan.oddNightSteps);
  const sunNames = activeNames(skincarePlan.sundayRecoverySteps);

  // Thứ 2 (2), Thứ 4 (4), Thứ 6 (6) -> Lịch Chẵn
  if (evenNames.length > 0) {
    for (const wd of [2, 4, 6]) {
      blueprints.push({
        id: `notif_skincare_even_wd${wd}`,
        title: `🌙 Lịch Tối Chẵn (${profileName})`,
        body: `Tối nay dùng: ${evenNames.join(" → ")} (Đã tách riêng khỏi AHA/BHA).`,
        trigger: {
          kind: "weekly",
          weekday: wd,
          hour: settings.nightSkincareHour,
          minute: settings.nightSkincareMinute,
        },
      });
    }
  }

  // Thứ 3 (3), Thứ 5 (5), Thứ 7 (7) -> Lịch Lẻ
  const effectiveOdd = oddNames.length > 0 ? oddNames : sunNames;
  if (effectiveOdd.length > 0) {
    for (const wd of [3, 5, 7]) {
      blueprints.push({
        id: `notif_skincare_odd_wd${wd}`,
        title: `🌙 Lịch Tối Lẻ (${profileName})`,
        body: `Tối nay dùng: ${effectiveOdd.join(" → ")} (Nghỉ Retinol tối nay để êm da).`,
        trigger: {
          kind: "weekly",
          weekday: wd,
          hour: settings.nightSkincareHour,
          minute: settings.nightSkincareMinute,
        },
      });
    }
  }

  // Chủ Nhật (1) -> Đêm Nghỉ Phục Hồi
  if (sunNames.length > 0) {
    blueprints.push({
      id: "notif_skincare_sunday_wd1",
      title: `🌿 Đêm Chủ Nhật Phục Hồi (${profileName})`,
      body: `Cho da nghỉ treatment mạnh! Tối nay chỉ dưỡng dịu nhẹ: ${sunNames.join(" → ")}.`,
      trigger: {
        kind: "weekly",
        weekday: 1,
        hour: settings.nightSkincareHour,
        minute: settings.nightSkincareMinute,
      },
    });
  }

  // 3. Nhắc các khung giờ uống Vitamin / Khoáng chất (DAILY)
  if (settings.supplementRemindersEnabled) {
    const slotClock: Record<
      SupplementSchedulePlan["slots"][number]["slotKey"],
      { hour: number; minute: number; label: string }
    > = {
      early_morning: { hour: 7, minute: 15, label: "Sáng sớm trước ăn" },
      after_breakfast: { hour: 8, minute: 30, label: "Sau bữa sáng no" },
      after_lunch: { hour: 12, minute: 30, label: "Sau bữa trưa" },
      evening: { hour: 19, minute: 30, label: "Sau bữa tối" },
    };

    for (const slot of supplementPlan.slots) {
      const validSupp = activeNames(slot.items);
      if (validSupp.length === 0) continue;
      const clk = slotClock[slot.slotKey];
      blueprints.push({
        id: `notif_supp_${slot.slotKey}`,
        title: `💊 Nhắc uống Vitamin • ${clk.label} (${profileName})`,
        body: `Đến giờ uống: ${validSupp.join(", ")} (đã chia giờ tránh cản trở hấp thu).`,
        trigger: {
          kind: "daily",
          hour: clk.hour,
          minute: clk.minute,
        },
      });
    }
  }

  // 4. Hẹn thông báo cảnh báo Hạn mở nắp PAO (trước 7 ngày & đúng ngày hết hạn lúc 09:00 sáng)
  if (settings.paoExpiryAlertsEnabled) {
    for (const item of shelfItems) {
      const pao = paoById.get(item.id);
      if (!pao || !pao.expiresAt) continue;

      const expDate = new Date(pao.expiresAt);
      expDate.setHours(9, 0, 0, 0);

      const warn7Date = new Date(expDate.getTime() - 7 * 24 * 60 * 60 * 1000);
      warn7Date.setHours(9, 0, 0, 0);

      if (warn7Date.getTime() > now.getTime()) {
        blueprints.push({
          id: `notif_pao_7d_${item.id}`,
          title: `⏳ Sắp hết hạn mở nắp sau 7 ngày!`,
          body: `"${item.name}" sẽ chạm mốc PAO ${pao.paoMonths}M sau 1 tuần nữa. Hãy kiểm tra mùi/màu và tranh thủ dùng nhé.`,
          trigger: {
            kind: "date",
            fireDateIso: warn7Date.toISOString(),
          },
        });
      }

      if (expDate.getTime() > now.getTime()) {
        blueprints.push({
          id: `notif_pao_due_${item.id}`,
          title: `⛔ Hết hạn mở nắp hôm nay (${pao.paoMonths}M)`,
          body: `"${item.name}" đã hết hạn an toàn sau khi mở nắp. Bạn nên ngưng dùng để tránh kích ứng da hoặc biến chất!`,
          trigger: {
            kind: "date",
            fireDateIso: expDate.toISOString(),
          },
        });
      }
    }
  }

  return blueprints;
}
