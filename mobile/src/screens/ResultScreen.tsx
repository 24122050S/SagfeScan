import React, { useEffect, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  ProfileScanResult,
  ScanAnalysisResponse,
  ScanStatus,
  UserProfile,
} from "../types/safescan";
import { getSmartSwapRecommendations } from "../lib/smartSwapService";
import {
  buildNutritionGauges,
  composeVietnameseVoiceScript,
} from "../lib/nutritionAndSpeechService";
import {
  speakVietnameseText,
  stopSpeakingNow,
} from "../lib/voiceSpeechBridge";
import SmartSwapSection from "../components/SmartSwapSection";

interface ResultScreenProps {
  analysis: ScanAnalysisResponse;
  thumbnailUri?: string;
  profiles: UserProfile[];
  shopeeAffiliateId?: string;
  lazadaAffiliateId?: string;
  autoSpeakResult?: boolean;
  seniorLargeText?: boolean;
  onUpdateAccessibility?: (patch: {
    autoSpeakResult?: boolean;
    seniorLargeText?: boolean;
  }) => void;
  onScanAnother: () => void;
  onCompareWithAnother?: (
    analysis: ScanAnalysisResponse,
    thumbnailUri?: string
  ) => void;
  onSaveToShelf?: (analysis: ScanAnalysisResponse, profileId: string) => void;
  onRefreshBarcodeFormula?: (barcode: string) => void;
}

const STATUS_THEME: Record<
  ScanStatus,
  {
    badgeLabel: string;
    heroTitle: string;
    heroBg: string;
    pillBg: string;
    pillText: string;
    dotColor: string;
    iconName: keyof typeof Ionicons.glyphMap;
  }
> = {
  RED: {
    badgeLabel: "ĐỎ • NGUY HIỂM / XUNG ĐỘT",
    heroTitle: "Không Nên Dùng — Có Xung Đột!",
    heroBg: "#dc2626",
    pillBg: "#ffe4e6",
    pillText: "#9f1239",
    dotColor: "#e11d48",
    iconName: "alert-circle",
  },
  YELLOW: {
    badgeLabel: "VÀNG • THẬN TRỌNG",
    heroTitle: "Cần Thận Trọng Khi Sử Dụng",
    heroBg: "#d97706",
    pillBg: "#fef3c7",
    pillText: "#92400e",
    dotColor: "#f59e0b",
    iconName: "warning",
  },
  GREEN: {
    badgeLabel: "XANH • AN TOÀN",
    heroTitle: "An Toàn — Phù Hợp Hồ Sơ",
    heroBg: "#059669",
    pillBg: "#d1fae5",
    pillText: "#065f46",
    dotColor: "#10b981",
    iconName: "shield-checkmark",
  },
};

export default function ResultScreen({
  analysis,
  thumbnailUri,
  profiles,
  shopeeAffiliateId,
  lazadaAffiliateId,
  autoSpeakResult = false,
  seniorLargeText = false,
  onUpdateAccessibility,
  onScanAnother,
  onCompareWithAnother,
  onSaveToShelf,
  onRefreshBarcodeFormula,
}: ResultScreenProps) {
  const [savedShelfProfileIds, setSavedShelfProfileIds] = useState<string[]>(
    []
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const results = analysis.profile_results || [];
  const [activeProfileId, setActiveProfileId] = useState<string>(
    results[0]?.profile_id || ""
  );

  const triggerSpeak = (targetProfileId?: string) => {
    const script = composeVietnameseVoiceScript(analysis, targetProfileId);
    speakVietnameseText(script, {
      onStart: () => setIsSpeaking(true),
      onFinishOrStop: () => setIsSpeaking(false),
    }).catch(() => setIsSpeaking(false));
  };

  const handleToggleSpeak = () => {
    Haptics.selectionAsync().catch(() => {});
    if (isSpeaking) {
      stopSpeakingNow().catch(() => {});
      setIsSpeaking(false);
    } else {
      triggerSpeak(activeProfileId);
    }
  };

  useEffect(() => {
    return () => {
      stopSpeakingNow().catch(() => {});
    };
  }, []);

  useEffect(() => {
    setSavedShelfProfileIds([]);
    stopSpeakingNow().catch(() => {});
    setIsSpeaking(false);

    if (!analysis.is_readable) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      if (autoSpeakResult) {
        triggerSpeak();
      }
      return;
    }

    if (results.length > 0) {
      const urgent =
        results.find((r) => r.status === "RED") ||
        results.find((r) => r.status === "YELLOW") ||
        results[0];
      setActiveProfileId(urgent.profile_id);

      if (urgent.status === "RED") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {}
        );
      } else if (urgent.status === "YELLOW") {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning
        ).catch(() => {});
      } else {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      }

      if (autoSpeakResult) {
        triggerSpeak(urgent.profile_id);
      }
    }
  }, [analysis]);

  const getAvatar = (profileId: string) =>
    profiles.find((p) => p.id === profileId)?.avatar || "🧑";

  const handleShareResult = async () => {
    const lines = results.map((r) => {
      const icon =
        r.status === "RED" ? "🔴 ĐỎ" : r.status === "YELLOW" ? "🟡 VÀNG" : "🟢 XANH";
      const subs =
        r.matched_substances.length > 0
          ? ` (${r.matched_substances.map((m) => m.name).join(", ")})`
          : "";
      return `• ${r.profile_name}: ${icon} — ${r.main_reason}${subs}`;
    });

    const msg = [
      `🛡️ SafeScan AI — Kết quả kiểm tra thành phần`,
      `📦 Sản phẩm: ${analysis.product_name}`,
      ...lines,
      `⚕️ Lưu ý: Kết quả mang tính tham khảo nhanh.`,
    ].join("\n");

    try {
      await Share.share({ message: msg });
    } catch {
      // ignore
    }
  };

  // Trường hợp ảnh bị mờ / nghiêng không đọc được chữ (Step 4.1)
  if (!analysis.is_readable) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.blurryCard}>
          <View style={styles.blurryIconWrap}>
            <Ionicons name="warning" size={34} color="#ffffff" />
          </View>
          <Text style={styles.blurryBadge}>CẦN CHỤP LẠI NHÃN RÕ HƠN</Text>
          <Text style={styles.blurryTitle}>
            AI Chưa Đọc Rõ Chữ Trên Bao Bì
          </Text>
          <Text style={styles.blurryDesc}>
            {analysis.unreadable_reason ||
              "Ảnh chụp hơi mờ, bị nghiêng hoặc không thấy rõ mục Thành phần (Ingredients). Vui lòng giữ chắc điện thoại cách nhãn 10–15cm và chụp lại."}
          </Text>

          <View style={styles.tipsBox}>
            <Text style={styles.tipsTitle}>Mẹo chụp nhanh trong 2 giây:</Text>
            <Text style={styles.tipItem}>
              • Xoay mặt sau sản phẩm có chữ &ldquo;Thành phần / Ingredients&rdquo;.
            </Text>
            <Text style={styles.tipItem}>
              • Bật biểu tượng Đèn Flash ⚡ góc trên phải nếu trong kệ siêu thị thiếu sáng.
            </Text>
            <Text style={styles.tipItem}>
              • Tránh bóng đèn phản chiếu trực tiếp gây lóa vỏ nilon.
            </Text>
          </View>

          <Pressable onPress={handleToggleSpeak} style={styles.voiceBlurryBtn}>
            <Ionicons
              name={isSpeaking ? "stop-circle" : "volume-high"}
              size={19}
              color="#92400e"
            />
            <Text style={styles.voiceBlurryBtnText}>
              {isSpeaking
                ? "Dừng đọc giọng nói"
                : "🔊 Nghe hướng dẫn chụp lại (Tiếng Việt)"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              stopSpeakingNow().catch(() => {});
              onScanAnother();
            }}
            style={styles.retakePrimaryBtn}
          >
            <Ionicons name="camera" size={19} color="#ffffff" />
            <Text style={styles.retakePrimaryBtnText}>Chụp Lại Ảnh Khác Ngay</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  const isMultiProfile = results.length > 1;
  const current: ProfileScanResult | undefined =
    results.find((r) => r.profile_id === activeProfileId) || results[0];

  if (!current) return null;

  const theme = STATUS_THEME[current.status] || STATUS_THEME.YELLOW;

  // Lọc danh sách hồ sơ thực tế đã tham gia lượt quét này để tìm Smart Swap an toàn 100%
  const evaluatedProfiles =
    profiles.filter((p) => results.some((r) => r.profile_id === p.id)) ||
    profiles;
  const activeSwapProfiles =
    evaluatedProfiles.length > 0 ? evaluatedProfiles : profiles;

  const hasConflictOrCaution =
    current.status === "RED" ||
    current.status === "YELLOW" ||
    results.some((r) => r.status === "RED");

  const smartSwaps = hasConflictOrCaution
    ? getSmartSwapRecommendations({
        currentAnalysis: analysis,
        profiles: activeSwapProfiles,
        shopeeAffiliateId,
        lazadaAffiliateId,
        maxItems: 3,
      })
    : [];

  const nutritionGauges = buildNutritionGauges(analysis.nutrition_facts);
  const fs = seniorLargeText ? 3.5 : 0;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Thanh trên cùng */}
      <View style={styles.topActionRow}>
        <Pressable
          onPress={() => {
            stopSpeakingNow().catch(() => {});
            onScanAnother();
          }}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={17} color="#334155" />
          <Text style={styles.backBtnText}>Quét sản phẩm khác</Text>
        </Pressable>

        <View style={styles.metaBadgesRow}>
          {analysis.duration_ms !== undefined && (
            <View style={styles.metaPill}>
              <Ionicons name="flash" size={12} color="#059669" />
              <Text style={styles.metaPillText}>
                {(analysis.duration_ms / 1000).toFixed(1)}s
              </Text>
            </View>
          )}
          <View style={styles.metaPill}>
            <Text style={styles.metaPillText}>
              {analysis.mode === "demo"
                ? "Nhãn Mẫu"
                : analysis.mode === "community_cache"
                ? `⚡ Cache Cộng Đồng ($0 AI • v${
                    analysis.cache_revision || 1
                  })`
                : analysis.mode === "offline"
                ? "Từ Điển Offline"
                : analysis.mode === "catalog"
                ? "Kho SP Việt Nam"
                : analysis.mode === "barcode"
                ? `Mã Vạch ${analysis.barcode || ""}`.trim()
                : analysis.stitched_frames_count &&
                  analysis.stitched_frames_count > 1
                ? `🧩 Ghép ${analysis.stitched_frames_count} Góc Chai Tròn`
                : "Gemini AI"}
            </Text>
          </View>
          <Pressable onPress={handleShareResult} style={styles.shareBtn}>
            <Ionicons name="share-social-outline" size={14} color="#059669" />
            <Text style={styles.shareBtnText}>Chia sẻ</Text>
          </Pressable>
        </View>
      </View>

      {/* Thông tin sản phẩm */}
      <View style={styles.productInfoCard}>
        {thumbnailUri ? (
          <Image source={{ uri: thumbnailUri }} style={styles.productThumb} />
        ) : (
          <View style={styles.productThumbPlaceholder}>
            <Ionicons name="cube-outline" size={24} color="#64748b" />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.categoryTag}>
            {analysis.product_category || "Sản phẩm tiêu dùng"}
          </Text>
          <Text
            numberOfLines={2}
            style={[styles.productTitle, { fontSize: 16 + fs }]}
          >
            {analysis.product_name || "Sản phẩm vừa quét"}
          </Text>
        </View>
      </View>

      {/* THANH TRỢ NĂNG GIỌNG NÓI TIẾNG VIỆT & CHỮ LỚN CHO ÔNG BÀ / MẸ BỈM */}
      <View style={styles.voiceBarCard}>
        <Pressable
          onPress={handleToggleSpeak}
          style={[
            styles.speakPrimaryBtn,
            isSpeaking && styles.speakPrimaryBtnActive,
          ]}
        >
          <Ionicons
            name={isSpeaking ? "stop-circle" : "volume-high"}
            size={20}
            color="#ffffff"
          />
          <Text style={[styles.speakPrimaryText, { fontSize: 13 + fs * 0.5 }]}>
            {isSpeaking ? "Dừng đọc" : "Đọc to kết quả"}
          </Text>
        </Pressable>

        {onUpdateAccessibility && (
          <>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                const nextVal = !autoSpeakResult;
                onUpdateAccessibility({ autoSpeakResult: nextVal });
                if (nextVal && !isSpeaking) {
                  triggerSpeak(current.profile_id);
                }
              }}
              style={[
                styles.accessChipBtn,
                autoSpeakResult && styles.accessChipBtnOn,
              ]}
            >
              <Ionicons
                name={autoSpeakResult ? "megaphone" : "megaphone-outline"}
                size={15}
                color={autoSpeakResult ? "#065f46" : "#475569"}
              />
              <Text
                style={[
                  styles.accessChipText,
                  autoSpeakResult && styles.accessChipTextOn,
                ]}
              >
                Tự đọc
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onUpdateAccessibility({ seniorLargeText: !seniorLargeText });
              }}
              style={[
                styles.accessChipBtn,
                seniorLargeText && styles.accessChipBtnOn,
              ]}
            >
              <Text
                style={[
                  styles.accessChipText,
                  { fontWeight: "900" },
                  seniorLargeText && styles.accessChipTextOn,
                ]}
              >
                Aa Chữ lớn
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Nút "Bao bì đổi mẫu mới - Chụp lại" cập nhật Kho Mã Vạch Cộng Đồng khi hãng đổi công thức */}
      {Boolean(analysis.barcode) && onRefreshBarcodeFormula && (
        <Pressable
          onPress={() => onRefreshBarcodeFormula(analysis.barcode!)}
          style={styles.refreshFormulaBtn}
        >
          <Ionicons name="refresh-circle" size={19} color="#4338ca" />
          <Text style={styles.refreshFormulaText}>
            Bao bì đổi mẫu mới / Đổi công thức? — Chụp lại để cập nhật mã{" "}
            {analysis.barcode}
          </Text>
        </Pressable>
      )}

      {/* Bảng tổng hợp Multi-Profile ("Mua hộ cả nhà" - Step 3.2) */}
      {isMultiProfile && (
        <View style={styles.familyCard}>
          <View style={styles.familyHeader}>
            <Ionicons name="people" size={17} color="#4f46e5" />
            <Text style={styles.familyHeaderTitle}>
              Kết Quả Cả Nhà ({results.length} người) — Chạm để xem
            </Text>
          </View>

          <View style={{ gap: 8 }}>
            {results.map((r) => {
              const t = STATUS_THEME[r.status];
              const selected = r.profile_id === current.profile_id;
              return (
                <Pressable
                  key={r.profile_id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setActiveProfileId(r.profile_id);
                    if (isSpeaking || autoSpeakResult) {
                      triggerSpeak(r.profile_id);
                    }
                  }}
                  style={[
                    styles.familyRow,
                    selected && styles.familyRowSelected,
                  ]}
                >
                  <Text style={{ fontSize: 20 }}>{getAvatar(r.profile_id)}</Text>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.familyMemberName}>
                      {r.profile_name}
                    </Text>
                    <Text numberOfLines={1} style={styles.familyMemberReason}>
                      {r.main_reason}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.familyStatusPill,
                      { backgroundColor: t.pillBg },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: t.dotColor },
                      ]}
                    />
                    <Text
                      style={[styles.familyStatusPillText, { color: t.pillText }]}
                    >
                      {r.status === "RED"
                        ? "ĐỎ"
                        : r.status === "YELLOW"
                        ? "VÀNG"
                        : "XANH"}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Khối Hero Status Lớn 3 Giây (Step 3.1) */}
      <View style={[styles.heroCard, { backgroundColor: theme.heroBg }]}>
        <View style={styles.heroHeaderRow}>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.heroBadgePill}>
              <Text style={styles.heroBadgePillText}>
                {getAvatar(current.profile_id)} {current.profile_name} •{" "}
                {theme.badgeLabel}
              </Text>
            </View>
            <Text
              style={[
                styles.heroTitleText,
                { fontSize: 22 + fs, lineHeight: 28 + fs },
              ]}
            >
              {theme.heroTitle}
            </Text>
          </View>

          <View style={styles.heroIconBox}>
            <Ionicons name={theme.iconName} size={34} color="#ffffff" />
          </View>
        </View>

        <Text
          style={[
            styles.heroMainReason,
            { fontSize: 14.5 + fs, lineHeight: 21 + fs },
          ]}
        >
          {current.main_reason}
        </Text>

        <View style={styles.heroAdviceBox}>
          <Text
            style={[
              styles.heroAdviceText,
              { fontSize: 13 + fs, lineHeight: 19 + fs },
            ]}
          >
            💡 Khuyến nghị: {current.advice}
          </Text>
        </View>
      </View>

      {/* BẢNG THẨM ĐỊNH ĐỊNH LƯỢNG DINH DƯỠNG (NUTRITION FACTS: ĐƯỜNG / MUỐI NATRI / KCAL) */}
      {nutritionGauges.length > 0 && (
        <View style={styles.nutritionCard}>
          <View style={styles.nutritionHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.nutritionTag}>
                📊 BẢNG ĐỊNH LƯỢNG DINH DƯỠNG ({analysis.nutrition_facts?.basis_label || "Trên 100g/ml"})
              </Text>
              <Text style={[styles.breakdownTitle, { fontSize: 15.5 + fs * 0.6 }]}>
                Chỉ Số Đường, Muối Natri & Năng Lượng
              </Text>
            </View>
          </View>

          <View style={styles.nutritionGrid}>
            {nutritionGauges.map((g) => {
              const gBg =
                g.level === "RED"
                  ? "#fff1f2"
                  : g.level === "YELLOW"
                  ? "#fffbeb"
                  : "#f0fdf4";
              const gBorder =
                g.level === "RED"
                  ? "#fecdd3"
                  : g.level === "YELLOW"
                  ? "#fde68a"
                  : "#bbf7d0";
              const gText =
                g.level === "RED"
                  ? "#9f1239"
                  : g.level === "YELLOW"
                  ? "#92400e"
                  : "#065f46";
              const pillColor =
                g.level === "RED"
                  ? "#e11d48"
                  : g.level === "YELLOW"
                  ? "#d97706"
                  : "#059669";

              return (
                <View
                  key={g.key}
                  style={[
                    styles.nutritionItemBox,
                    { backgroundColor: gBg, borderColor: gBorder },
                  ]}
                >
                  <View style={styles.substanceTopRow}>
                    <Text
                      style={[
                        styles.nutritionMetricLabel,
                        { fontSize: 12 + fs * 0.5 },
                      ]}
                    >
                      {g.label}
                    </Text>
                    <View
                      style={[
                        styles.nutritionLevelPill,
                        { backgroundColor: pillColor },
                      ]}
                    >
                      <Text style={styles.nutritionLevelPillText}>
                        {g.levelLabel}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.nutritionMetricValue,
                      { color: gText, fontSize: 17 + fs },
                    ]}
                  >
                    {g.valueText}
                  </Text>
                  <Text
                    style={[
                      styles.nutritionMetricSub,
                      { fontSize: 11.5 + fs * 0.5 },
                    ]}
                  >
                    {g.dailyNote}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Ngay dưới cảnh báo Đèn Đỏ: Gợi ý 2–3 sản phẩm thay thế an toàn tại Việt Nam (Smart Swap + Affiliate) */}
      {current.status === "RED" && smartSwaps.length > 0 && (
        <SmartSwapSection swaps={smartSwaps} isRedAlert />
      )}

      {/* Khối Chi Tiết Bóc Tách Thành Phần (Ingredient Breakdown) */}
      <View style={styles.breakdownCard}>
        <Text style={styles.breakdownTitle}>
          {current.matched_substances.length > 0
            ? `Chi Tiết Chất Gây Xung Đột (${current.matched_substances.length})`
            : "Kiểm Tra Tương Thích Thành Phần"}
        </Text>

        {current.matched_substances.length === 0 ? (
          <View style={styles.safeExplainBox}>
            <Text style={styles.safeExplainText}>
              Không phát hiện chất gây dị ứng, chất cấm thai kỳ hay hoạt chất xung đột nào với hồ sơ &ldquo;{current.profile_name}&rdquo;.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {current.matched_substances.map((sub, idx) => {
              const isRed = sub.severity === "RED";
              return (
                <View
                  key={`${sub.name}-${idx}`}
                  style={[
                    styles.substanceItem,
                    isRed ? styles.substanceRed : styles.substanceYellow,
                  ]}
                >
                  <View style={styles.substanceTopRow}>
                    <Text
                      style={[
                        styles.substanceName,
                        {
                          color: isRed ? "#881337" : "#78350f",
                          fontSize: 14 + fs,
                        },
                      ]}
                    >
                      {sub.name}
                    </Text>
                    <View
                      style={[
                        styles.severityTag,
                        { backgroundColor: isRed ? "#e11d48" : "#d97706" },
                      ]}
                    >
                      <Text style={styles.severityTagText}>
                        {isRed ? "ĐỎ" : "VÀNG"}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.substanceReason,
                      {
                        color: isRed ? "#9f1239" : "#92400e",
                        fontSize: 12.5 + fs,
                        lineHeight: 18 + fs,
                      },
                    ]}
                  >
                    → {sub.reason}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {analysis.beneficial_ingredients &&
          analysis.beneficial_ingredients.length > 0 && (
            <View style={styles.beneficialSection}>
              <Text style={styles.beneficialHeading}>
                🌟 ĐIỂM CỘNG THÀNH PHẦN LÀNH TÍNH CÓ TRONG SẢN PHẨM:
              </Text>
              <View style={styles.ingWrap}>
                {analysis.beneficial_ingredients.map((good, idx) => (
                  <View key={`${good}-${idx}`} style={styles.beneficialChip}>
                    <Ionicons
                      name="sparkles"
                      size={12}
                      color="#047857"
                    />
                    <Text style={styles.beneficialChipText}>{good}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

        {analysis.detected_ingredients?.length > 0 && (
          <View style={styles.allIngredientsSection}>
            <Text style={styles.allIngredientsHeading}>
              BẢNG THÀNH PHẦN AI ĐỌC ĐƯỢC TỪ BAO BÌ:
            </Text>
            <View style={styles.ingWrap}>
              {analysis.detected_ingredients.map((ing, idx) => {
                const flagged = current.matched_substances.some(
                  (m) =>
                    m.name.toLowerCase().includes(ing.toLowerCase()) ||
                    ing
                      .toLowerCase()
                      .includes(m.name.split(" ")[0].toLowerCase())
                );
                return (
                  <View
                    key={`${ing}-${idx}`}
                    style={[styles.ingChip, flagged && styles.ingChipFlagged]}
                  >
                    <Text
                      style={[
                        styles.ingChipText,
                        flagged && styles.ingChipTextFlagged,
                      ]}
                    >
                      {ing}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </View>

      {/* Với mức Đèn Vàng (hoặc thành viên khác dính Đỏ), hiển thị Smart Swap ngay sau bảng bóc tách */}
      {current.status !== "RED" && smartSwaps.length > 0 && (
        <SmartSwapSection
          swaps={smartSwaps}
          isRedAlert={results.some((r) => r.status === "RED")}
        />
      )}

      {/* Miễn trừ trách nhiệm y tế (Phase 5) */}
      <View style={styles.disclaimerBox}>
        <Ionicons name="information-circle-outline" size={18} color="#64748b" />
        <Text style={styles.disclaimerText}>
          Kết quả do AI phân tích nhãn mang tính tham khảo nhanh, không thay thế chẩn đoán từ bác sĩ. Luôn kiểm tra kỹ vỏ hộp gốc nếu có tiền sử dị ứng nặng.
        </Text>
      </View>

      {onSaveToShelf && (
        <Pressable
          disabled={savedShelfProfileIds.includes(current.profile_id)}
          onPress={() => {
            onSaveToShelf(analysis, current.profile_id);
            setSavedShelfProfileIds((prev) =>
              prev.includes(current.profile_id)
                ? prev
                : [...prev, current.profile_id]
            );
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          }}
          style={styles.saveShelfBtn}
        >
          <Ionicons
            name={
              savedShelfProfileIds.includes(current.profile_id)
                ? "checkmark-circle"
                : "cube-outline"
            }
            size={19}
            color="#065f46"
          />
          <Text style={styles.saveShelfBtnText}>
            {savedShelfProfileIds.includes(current.profile_id)
              ? `Đã lưu vào Tủ Đồ của ${current.profile_name}!`
              : `Lưu vào Tủ Đồ ở nhà (Xếp lịch dùng thông minh)`}
          </Text>
        </Pressable>
      )}

      {onCompareWithAnother && (
        <Pressable
          onPress={() => onCompareWithAnother(analysis, thumbnailUri)}
          style={styles.battleShortcutBtn}
        >
          <Ionicons name="scale-outline" size={20} color="#ffffff" />
          <View style={{ flex: 1 }}>
            <Text style={styles.battleShortcutTitle}>
              Đặt Lên Bàn Cân Với Món Bên Cạnh ⚖️
            </Text>
            <Text style={styles.battleShortcutSub}>
              Ghim món này vào Ô A và chụp thêm hộp kế bên để xem món nào an toàn hơn
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#c7d2fe" />
        </Pressable>
      )}

      <Pressable
        onPress={() => {
          stopSpeakingNow().catch(() => {});
          onScanAnother();
        }}
        style={styles.scanNextBtn}
      >
        <Ionicons name="camera" size={19} color="#ffffff" />
        <Text style={styles.scanNextBtnText}>Quét Tiếp Sản Phẩm Khác</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 34,
    gap: 14,
  },
  blurryCard: {
    backgroundColor: "#fffbeb",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#fcd34d",
    padding: 22,
    alignItems: "center",
    gap: 12,
  },
  blurryIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#f59e0b",
    alignItems: "center",
    justifyContent: "center",
  },
  blurryBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: "#92400e",
    backgroundColor: "#fde68a",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  blurryTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: "#0f172a",
    textAlign: "center",
  },
  blurryDesc: {
    fontSize: 13.5,
    color: "#334155",
    textAlign: "center",
    lineHeight: 20,
  },
  tipsBox: {
    width: "100%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#fde68a",
    gap: 6,
  },
  tipsTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  tipItem: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 17,
  },
  retakePrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 16,
    width: "100%",
    marginTop: 4,
  },
  retakePrimaryBtnText: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "800",
  },
  voiceBlurryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#fef3c7",
    borderWidth: 1,
    borderColor: "#f59e0b",
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 14,
    width: "100%",
  },
  voiceBlurryBtnText: {
    color: "#92400e",
    fontSize: 13,
    fontWeight: "800",
  },
  voiceBarCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  speakPrimaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#0f766e",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 13,
  },
  speakPrimaryBtnActive: {
    backgroundColor: "#e11d48",
  },
  speakPrimaryText: {
    color: "#ffffff",
    fontWeight: "800",
  },
  accessChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 13,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  accessChipBtnOn: {
    backgroundColor: "#ecfdf5",
    borderColor: "#10b981",
  },
  accessChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  accessChipTextOn: {
    color: "#065f46",
    fontWeight: "800",
  },
  nutritionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    gap: 11,
  },
  nutritionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nutritionTag: {
    fontSize: 10,
    fontWeight: "900",
    color: "#0f766e",
    letterSpacing: 0.4,
  },
  nutritionGrid: {
    gap: 9,
  },
  nutritionItemBox: {
    borderRadius: 15,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  nutritionMetricLabel: {
    fontWeight: "800",
    color: "#334155",
  },
  nutritionLevelPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  nutritionLevelPillText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "900",
  },
  nutritionMetricValue: {
    fontWeight: "900",
  },
  nutritionMetricSub: {
    color: "#475569",
    fontWeight: "600",
  },
  topActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  backBtnText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  metaBadgesRow: {
    flexDirection: "row",
    gap: 6,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  metaPillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#475569",
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  shareBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#059669",
  },
  beneficialSection: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 12,
    gap: 8,
  },
  beneficialHeading: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#059669",
    letterSpacing: 0.4,
  },
  beneficialChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  beneficialChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#065f46",
  },
  productInfoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  productThumb: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: "#f1f5f9",
  },
  productThumbPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  categoryTag: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
  },
  productTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  refreshFormulaBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    marginTop: -4,
  },
  refreshFormulaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: "#3730a3",
    lineHeight: 16,
  },
  familyCard: {
    backgroundColor: "#eef2ff",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: "#c7d2fe",
    gap: 10,
  },
  familyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  familyHeaderTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1e1b4b",
  },
  familyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.75)",
    borderRadius: 15,
    padding: 11,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  familyRowSelected: {
    backgroundColor: "#ffffff",
    borderColor: "#4f46e5",
    borderWidth: 2,
  },
  familyMemberName: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  familyMemberReason: {
    fontSize: 11.5,
    color: "#64748b",
    marginTop: 1,
  },
  familyStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  familyStatusPillText: {
    fontSize: 11,
    fontWeight: "900",
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    gap: 12,
  },
  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  heroBadgePill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroBadgePillText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "800",
  },
  heroTitleText: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28,
  },
  heroIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroMainReason: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "600",
    lineHeight: 21,
  },
  heroAdviceBox: {
    backgroundColor: "rgba(0,0,0,0.22)",
    borderRadius: 14,
    padding: 12,
  },
  heroAdviceText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
  breakdownCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  breakdownTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  safeExplainBox: {
    backgroundColor: "#ecfdf5",
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: "#a7f3d0",
  },
  safeExplainText: {
    fontSize: 13,
    color: "#065f46",
    lineHeight: 19,
  },
  substanceItem: {
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    gap: 6,
  },
  substanceRed: {
    backgroundColor: "#fff1f2",
    borderColor: "#fecdd3",
  },
  substanceYellow: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  substanceTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  substanceName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
  },
  severityTag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  severityTagText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "900",
  },
  substanceReason: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  allIngredientsSection: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 12,
    gap: 8,
  },
  allIngredientsHeading: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#94a3b8",
    letterSpacing: 0.5,
  },
  ingWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  ingChip: {
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  ingChipFlagged: {
    backgroundColor: "#ffe4e6",
    borderWidth: 1,
    borderColor: "#fda4af",
  },
  ingChipText: {
    fontSize: 11.5,
    color: "#334155",
    fontWeight: "600",
  },
  ingChipTextFlagged: {
    color: "#9f1239",
    fontWeight: "800",
  },
  disclaimerBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#f1f5f9",
    padding: 12,
    borderRadius: 15,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11.5,
    color: "#64748b",
    lineHeight: 17,
  },
  saveShelfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#ecfdf5",
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    paddingVertical: 13.5,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  saveShelfBtnText: {
    color: "#065f46",
    fontSize: 13.5,
    fontWeight: "800",
  },
  battleShortcutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "#4338ca",
    padding: 15,
    borderRadius: 18,
  },
  battleShortcutTitle: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  battleShortcutSub: {
    color: "#e0e7ff",
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  scanNextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#0f172a",
    paddingVertical: 15,
    borderRadius: 16,
  },
  scanNextBtnText: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "800",
  },
});
