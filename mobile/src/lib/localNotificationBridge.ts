import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import {
  ShelfItem,
  ShelfReminderSettings,
  SkincareRoutinePlan,
  SupplementSchedulePlan,
} from "../types/safescan";
import { buildShelfNotificationBlueprints } from "./paoAndReminderService";

export const SAFESCAN_REMINDER_CHANNEL_ID = "safescan-shelf-reminders";

let handlerConfigured = false;

export function ensureNotificationForegroundHandler(): void {
  if (handlerConfigured) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Bỏ qua an toàn trên môi trường không hỗ trợ native notifications
  }
}

async function ensurePermissionAndChannel(): Promise<boolean> {
  ensureNotificationForegroundHandler();

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;

  if (status !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }

  if (status !== "granted") {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(
      SAFESCAN_REMINDER_CHANNEL_ID,
      {
        name: "Nhắc lịch Vitamin, Skincare & Hạn mở nắp PAO",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 220, 140, 220],
        lightColor: "#059669",
        sound: "default",
      }
    );
  }

  return true;
}

/**
 * Đồng bộ toàn bộ lịch nhắc uống Vitamin, lịch Skincare Chẵn/Lẻ và cảnh báo Hạn mở nắp PAO
 * vào bộ hẹn giờ thông báo cục bộ của iOS / Android (chạy 100% Offline, chi phí $0).
 */
export async function syncShelfRemindersWithOS({
  profileName,
  shelfItems,
  skincarePlan,
  supplementPlan,
  settings,
}: {
  profileName: string;
  shelfItems: ShelfItem[];
  skincarePlan: SkincareRoutinePlan;
  supplementPlan: SupplementSchedulePlan;
  settings: ShelfReminderSettings;
}): Promise<{
  granted: boolean;
  scheduledCount: number;
}> {
  if (!settings.enabled) {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // ignore
    }
    return { granted: true, scheduledCount: 0 };
  }

  const granted = await ensurePermissionAndChannel();
  if (!granted) {
    return { granted: false, scheduledCount: 0 };
  }

  // Xóa sạch lịch cũ trước khi nạp bộ lịch mới để không bao giờ bị trùng chuông báo
  await Notifications.cancelAllScheduledNotificationsAsync();

  const blueprints = buildShelfNotificationBlueprints({
    profileName,
    shelfItems,
    skincarePlan,
    supplementPlan,
    settings,
  });

  let scheduledCount = 0;
  for (const bp of blueprints) {
    try {
      if (bp.trigger.kind === "daily") {
        await Notifications.scheduleNotificationAsync({
          identifier: bp.id,
          content: {
            title: bp.title,
            body: bp.body,
            sound: "default",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            channelId: SAFESCAN_REMINDER_CHANNEL_ID,
            hour: bp.trigger.hour,
            minute: bp.trigger.minute,
          },
        });
        scheduledCount++;
      } else if (bp.trigger.kind === "weekly") {
        await Notifications.scheduleNotificationAsync({
          identifier: bp.id,
          content: {
            title: bp.title,
            body: bp.body,
            sound: "default",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            channelId: SAFESCAN_REMINDER_CHANNEL_ID,
            weekday: bp.trigger.weekday,
            hour: bp.trigger.hour,
            minute: bp.trigger.minute,
          },
        });
        scheduledCount++;
      } else if (bp.trigger.kind === "date") {
        const targetDate = new Date(bp.trigger.fireDateIso);
        if (targetDate.getTime() > Date.now() + 5000) {
          await Notifications.scheduleNotificationAsync({
            identifier: bp.id,
            content: {
              title: bp.title,
              body: bp.body,
              sound: "default",
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              channelId: SAFESCAN_REMINDER_CHANNEL_ID,
              date: targetDate,
            },
          });
          scheduledCount++;
        }
      }
    } catch (err) {
      console.warn("Không thể đặt lịch thông báo:", bp.id, err);
    }
  }

  return {
    granted: true,
    scheduledCount,
  };
}

/**
 * Bắn thử 1 thông báo nhắc việc thực tế sau 3 giây để người dùng kiểm tra chuông/banner trên máy.
 */
export async function triggerInstantTestNotification(
  profileName: string
): Promise<boolean> {
  const granted = await ensurePermissionAndChannel();
  if (!granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `🔔 SafeScan AI • Nhắc Lịch Tủ Đồ (${profileName})`,
      body: "Chuông nhắc uống Vitamin, lịch bôi Retinol/BHA Chẵn-Lẻ và cảnh báo Hạn mở nắp PAO đã hoạt động tốt trên máy bạn!",
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      channelId: SAFESCAN_REMINDER_CHANNEL_ID,
      seconds: 3,
      repeats: false,
    },
  });

  return true;
}
