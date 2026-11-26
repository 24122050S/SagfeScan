import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import {
  BattleComparisonResult,
  BattleSideSummary,
  BattleSlotInput,
  ScanAnalysisResponse,
  ScanStatus,
  TargetSelection,
  UserProfile,
} from "../types/safescan";
import { PRESET_BATTLE_PAIRS, PresetBattlePair } from "../lib/battleService";
import { getSmartSwapRecommendations } from "../lib/smartSwapService";
import SmartSwapSection from "../components/SmartSwapSection";
import TextIngredientsModal from "../components/TextIngredientsModal";

interface BattleScreenProps {
  profiles: UserProfile[];
  selectedTarget: TargetSelection;
  onSelectTarget: (target: TargetSelection) => void;
  slotA: BattleSlotInput | null;
  slotB: BattleSlotInput | null;
  onChangeSlotA: (slot: BattleSlotInput | null) => void;
  onChangeSlotB: (slot: BattleSlotInput | null) => void;
  battleResult: BattleComparisonResult | null;
  onClearBattleResult: () => void;
  isComparing: boolean;
  statusMessage?: string | null;
  hasApiKey: boolean;
  shopeeAffiliateId?: string;
  lazadaAffiliateId?: string;
  onStartCompare: (a: BattleSlotInput, b: BattleSlotInput) => void;
  onCancelCompare: () => void;
  onInspectSingleResult: (
    analysis: ScanAnalysisResponse,
    thumbnailUri?: string
  ) => void;
}

const STATUS_BADGE: Record<
  ScanStatus,
  { label: string; bg: string; text: string; bar: string }
> = {
  GREEN: {
    label: "🟢 XANH • An toàn",
    bg: "#d1fae5",
    text: "#065f46",
    bar: "#10b981",
  },
  YELLOW: {
    label: "🟡 VÀNG • Lưu ý",
    bg: "#fef3c7",
    text: "#92400e",
    bar: "#f59e0b",
  },
  RED: {
    label: "🔴 ĐỎ • Xung đột",
    bg: "#ffe4e6",
    text: "#9f1239",
    bar: "#e11d48",
  },
};

export default function BattleScreen({
  profiles,
  selectedTarget,
  onSelectTarget,
  slotA,
  slotB,
  onChangeSlotA,
  onChangeSlotB,
  battleResult,
  onClearBattleResult,
  isComparing,
  statusMessage,
  hasApiKey,
  shopeeAffiliateId,
  lazadaAffiliateId,
  onStartCompare,
  onCancelCompare,
  onInspectSingleResult,
}: BattleScreenProps) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  // "A_THEN_B" cho phép chụp liên tiếp 2 bao bì không cần thoát kính ngắm!
  const [capturePlan, setCapturePlan] = useState<"A" | "B" | "A_THEN_B">(
    "A_THEN_B"
  );
  const [currentShotSide, setCurrentShotSide] = useState<"A" | "B">("A");
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [isProcessingShot, setIsProcessingShot] = useState(false);

  const [textModalSide, setTextModalSide] = useState<"A" | "B" | null>(null);
  const [elapsedTenths, setElapsedTenths] = useState(0);

  useEffect(() => {
    if (!isComparing) {
      setElapsedTenths(0);
      return;
    }
    const timer = setInterval(() => setElapsedTenths((t) => t + 1), 100);
    return () => clearInterval(timer);
  }, [isComparing]);

  useEffect(() => {
    if (!battleResult) return;
    if (battleResult.winner === "BOTH_UNSAFE") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {}
      );
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    }
  }, [battleResult]);

  const compressPhotoToSlot = async (
    uri: string,
    width: number | undefined,
    sideLabel: string
  ): Promise<BattleSlotInput> => {
    const resizeOps = width && width > 1200 ? [{ resize: { width: 1200 } }] : [];
    const main = await ImageManipulator.manipulateAsync(uri, resizeOps, {
      compress: 0.8,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });

    return {
      id: `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sourceType: "camera",
      labelHint: sideLabel,
      previewUri: main.uri,
      base64Data: main.base64 || "",
    };
  };

  const openDualOrSingleCamera = async (plan: "A" | "B" | "A_THEN_B") => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!cameraPermission?.granted) {
      const perm = await requestCameraPermission();
      if (!perm.granted) {
        Alert.alert(
          "Cần quyền Camera",
          "Vui lòng cho phép truy cập Camera để chụp 2 bao bì sản phẩm đặt lên bàn cân."
        );
        return;
      }
    }
    setCapturePlan(plan);
    setCurrentShotSide(plan === "B" ? "B" : "A");
    setTorchEnabled(false);
    setCameraOpen(true);
  };

  const handleShutterPress = async () => {
    if (!cameraRef.current || isProcessingShot) return;
    setIsProcessingShot(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.86 });
      if (!photo?.uri) return;

      const builtSlot = await compressPhotoToSlot(
        photo.uri,
        photo.width,
        currentShotSide === "A" ? "Sản phẩm A (Ảnh chụp)" : "Sản phẩm B (Ảnh chụp)"
      );

      onClearBattleResult();

      if (currentShotSide === "A") {
        onChangeSlotA(builtSlot);
        if (capturePlan === "A_THEN_B") {
          // Chuyển mượt ngay sang chụp Món B trong cùng kính ngắm!
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});
          setCurrentShotSide("B");
        } else {
          setCameraOpen(false);
        }
      } else {
        onChangeSlotB(builtSlot);
        setCameraOpen(false);
      }
    } catch {
      Alert.alert("Lỗi chụp ảnh", "Không thể lưu ảnh vừa chụp, vui lòng thử lại.");
    } finally {
      setIsProcessingShot(false);
    }
  };

  const handlePickGalleryForSide = async (side: "A" | "B") => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Cần quyền Thư viện", "Vui lòng cấp quyền chọn ảnh từ thư viện.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.88,
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      const slot = await compressPhotoToSlot(
        asset.uri,
        asset.width,
        side === "A" ? "Sản phẩm A" : "Sản phẩm B"
      );
      onClearBattleResult();
      if (side === "A") onChangeSlotA(slot);
      else onChangeSlotB(slot);
    }
  };

  const handleSelectPresetPair = (pair: PresetBattlePair) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onChangeSlotA(pair.slotA);
    onChangeSlotB(pair.slotB);
    onStartCompare(pair.slotA, pair.slotB);
  };

  const handleShareBattle = async () => {
    if (!battleResult) return;
    const { sideA, sideB } = battleResult;
    const msg = [
      `⚖️ SafeScan AI — Đặt Lên Bàn Cân`,
      `🏆 Kết luận: ${battleResult.headline}`,
      `• Món A (${sideA.analysis.product_name}): ${sideA.safetyScore}/100 điểm [${sideA.overallStatus}]`,
      `• Món B (${sideB.analysis.product_name}): ${sideB.safetyScore}/100 điểm [${sideB.overallStatus}]`,
      `💡 Lý do: ${battleResult.verdictReason}`,
    ].join("\n");
    try {
      await Share.share({ message: msg });
    } catch {
      // ignore
    }
  };

  const getAvatar = (profileId: string) =>
    profiles.find((p) => p.id === profileId)?.avatar || "🧑";

  const renderSlotSetupCard = (
    side: "A" | "B",
    slot: BattleSlotInput | null,
    onClear: () => void
  ) => {
    const isSideA = side === "A";
    const accent = isSideA ? "#059669" : "#4f46e5";
    const lightBg = isSideA ? "#ecfdf5" : "#eef2ff";

    return (
      <View style={styles.slotCard}>
        <View style={styles.slotCardHeader}>
          <View style={[styles.slotTagPill, { backgroundColor: lightBg }]}>
            <Text style={[styles.slotTagText, { color: accent }]}>
              MÓN {side}
            </Text>
          </View>
          {slot && !isComparing && (
            <Pressable onPress={onClear} hitSlop={8}>
              <Ionicons name="close-circle" size={19} color="#94a3b8" />
            </Pressable>
          )}
        </View>

        {slot ? (
          <View style={styles.filledSlotBody}>
            {slot.previewUri ? (
              <Image
                source={{ uri: slot.previewUri }}
                style={styles.slotPreviewImg}
              />
            ) : (
              <View
                style={[
                  styles.slotTextBadgeBox,
                  { backgroundColor: lightBg },
                ]}
              >
                <Ionicons
                  name={
                    slot.sourceType === "existing_scan"
                      ? "checkmark-done-circle"
                      : "document-text"
                  }
                  size={28}
                  color={accent}
                />
              </View>
            )}
            <Text numberOfLines={2} style={styles.slotProductTitle}>
              {slot.precomputedAnalysis?.product_name ||
                slot.labelHint ||
                `Sản phẩm ${side}`}
            </Text>
            <Text style={styles.slotSourceSub}>
              {slot.sourceType === "camera"
                ? "📷 Ảnh bao bì đã sẵn sàng"
                : slot.sourceType === "existing_scan"
                ? "⚡ Ghim từ lượt quét vừa xong"
                : "📋 Bảng thành phần văn bản"}
            </Text>

            {!isComparing && (
              <View style={styles.slotMiniReplaceRow}>
                <Pressable
                  onPress={() => openDualOrSingleCamera(side)}
                  style={styles.miniReplaceBtn}
                >
                  <Ionicons name="camera-outline" size={14} color="#334155" />
                  <Text style={styles.miniReplaceText}>Chụp lại</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTextModalSide(side)}
                  style={styles.miniReplaceBtn}
                >
                  <Ionicons name="list-outline" size={14} color="#334155" />
                  <Text style={styles.miniReplaceText}>Đổi SP</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.emptySlotBody}>
            <Pressable
              disabled={isComparing}
              onPress={() => openDualOrSingleCamera(side)}
              style={[styles.slotPrimaryCamBtn, { backgroundColor: accent }]}
            >
              <Ionicons name="camera" size={20} color="#ffffff" />
              <Text style={styles.slotPrimaryCamText}>Chụp Món {side}</Text>
            </Pressable>

            <Pressable
              disabled={isComparing}
              onPress={() => handlePickGalleryForSide(side)}
              style={styles.slotSecondaryBtn}
            >
              <Ionicons name="images-outline" size={15} color="#334155" />
              <Text style={styles.slotSecondaryText}>Chọn ảnh</Text>
            </Pressable>

            <Pressable
              disabled={isComparing}
              onPress={() => setTextModalSide(side)}
              style={styles.slotSecondaryBtn}
            >
              <Ionicons name="storefront-outline" size={15} color="#059669" />
              <Text style={[styles.slotSecondaryText, { color: "#065f46" }]}>
                Kho SP / Dán chữ
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  const renderResultColumn = (
    sideLabel: "A" | "B",
    summary: BattleSideSummary,
    isWinner: boolean
  ) => {
    const badge = STATUS_BADGE[summary.overallStatus];
    const allMatched = summary.analysis.profile_results.flatMap(
      (r) => r.matched_substances
    );
    const uniqueMatchedNames = Array.from(
      new Set(allMatched.map((m) => m.name))
    );

    return (
      <View
        style={[
          styles.resultCol,
          isWinner && styles.resultColWinner,
          summary.overallStatus === "RED" &&
            !isWinner &&
            styles.resultColDanger,
        ]}
      >
        {isWinner ? (
          <View style={styles.winnerCrownPill}>
            <Ionicons name="trophy" size={12} color="#ffffff" />
            <Text style={styles.winnerCrownText}>NÊN CHỌN</Text>
          </View>
        ) : (
          <View style={styles.normalSideHeaderPill}>
            <Text style={styles.normalSideHeaderText}>MÓN {sideLabel}</Text>
          </View>
        )}

        {summary.thumbnailUri && (
          <Image
            source={{ uri: summary.thumbnailUri }}
            style={styles.resultColThumb}
          />
        )}

        <Text numberOfLines={2} style={styles.resultColTitle}>
          {summary.analysis.product_name}
        </Text>

        {/* Điểm số An Toàn 0 - 100 */}
        <View style={styles.scoreBlock}>
          <View style={styles.scoreRow}>
            <Text style={[styles.scoreBigNum, { color: badge.bar }]}>
              {summary.safetyScore}
            </Text>
            <Text style={styles.scoreOutOf}>/100 điểm</Text>
          </View>
          <View style={styles.scoreTrack}>
            <View
              style={[
                styles.scoreFill,
                {
                  width: `${summary.safetyScore}%`,
                  backgroundColor: badge.bar,
                },
              ]}
            />
          </View>
        </View>

        {/* Đèn giao thông tổng */}
        <View style={[styles.colStatusBadge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.colStatusBadgeText, { color: badge.text }]}>
            {badge.label}
          </Text>
        </View>

        {/* Trạng thái rút gọn từng người khi chọn Cả Nhà */}
        {summary.analysis.profile_results.length > 1 && (
          <View style={styles.perMemberMiniList}>
            {summary.analysis.profile_results.map((pr) => (
              <View key={pr.profile_id} style={styles.perMemberMiniRow}>
                <Text style={{ fontSize: 12 }}>{getAvatar(pr.profile_id)}</Text>
                <Text numberOfLines={1} style={styles.perMemberMiniName}>
                  {pr.profile_name}
                </Text>
                <Text style={{ fontSize: 11 }}>
                  {pr.status === "RED"
                    ? "🔴"
                    : pr.status === "YELLOW"
                    ? "🟡"
                    : "🟢"}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Các chất vi phạm */}
        <View style={styles.colSection}>
          <Text style={styles.colSectionLabel}>XUNG ĐỘT PHÁT HIỆN:</Text>
          {uniqueMatchedNames.length === 0 ? (
            <Text style={styles.zeroConflictText}>
              ✓ Không có chất xung đột!
            </Text>
          ) : (
            uniqueMatchedNames.slice(0, 4).map((name) => (
              <Text key={name} numberOfLines={2} style={styles.conflictBullet}>
                • {name}
              </Text>
            ))
          )}
        </View>

        {/* Điểm cộng lành tính */}
        {(summary.analysis.beneficial_ingredients || []).length > 0 && (
          <View style={styles.colSection}>
            <Text style={[styles.colSectionLabel, { color: "#059669" }]}>
              ĐIỂM CỘNG LÀNH TÍNH:
            </Text>
            {(summary.analysis.beneficial_ingredients || [])
              .slice(0, 3)
              .map((good) => (
                <Text key={good} numberOfLines={2} style={styles.goodBullet}>
                  🌟 {good}
                </Text>
              ))}
          </View>
        )}

        <Pressable
          onPress={() =>
            onInspectSingleResult(summary.analysis, summary.thumbnailUri)
          }
          style={styles.inspectDetailBtn}
        >
          <Text style={styles.inspectDetailBtnText}>Xem bảng phân tích</Text>
          <Ionicons name="chevron-forward" size={13} color="#059669" />
        </Pressable>
      </View>
    );
  };

  // ================= MÀN HÌNH KẾT QUẢ BÀN CÂN SONG SONG =================
  if (battleResult) {
    const verdictBg =
      battleResult.winner === "BOTH_UNSAFE"
        ? "#dc2626"
        : battleResult.winner === "TIE"
        ? "#4f46e5"
        : "#059669";

    return (
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topResultBar}>
          <Pressable
            onPress={onClearBattleResult}
            style={styles.backToSetupBtn}
          >
            <Ionicons name="arrow-back" size={16} color="#334155" />
            <Text style={styles.backToSetupText}>Đổi cặp sản phẩm</Text>
          </Pressable>

          <View style={{ flexDirection: "row", gap: 6 }}>
            <View style={styles.timePill}>
              <Ionicons name="flash" size={12} color="#059669" />
              <Text style={styles.timePillText}>
                {(battleResult.durationMs / 1000).toFixed(1)}s
              </Text>
            </View>
            <Pressable onPress={handleShareBattle} style={styles.sharePill}>
              <Ionicons name="share-social-outline" size={14} color="#059669" />
              <Text style={styles.sharePillText}>Chia sẻ</Text>
            </Pressable>
          </View>
        </View>

        {/* Banner Phán Quyết Chung Cuộc */}
        <View style={[styles.verdictHeroCard, { backgroundColor: verdictBg }]}>
          <View style={styles.verdictBadgeRow}>
            <Ionicons
              name={
                battleResult.winner === "BOTH_UNSAFE"
                  ? "alert-circle"
                  : battleResult.winner === "TIE"
                  ? "swap-horizontal"
                  : "trophy"
              }
              size={26}
              color="#ffffff"
            />
            <Text style={styles.verdictSubLabel}>
              PHÁN QUYẾT BÀN CÂN SAFESCAN AI
            </Text>
          </View>

          <Text style={styles.verdictHeadline}>{battleResult.headline}</Text>
          <Text style={styles.verdictReasonText}>
            {battleResult.verdictReason}
          </Text>

          <View style={styles.verdictTipBox}>
            <Text style={styles.verdictTipText}>
              💡 {battleResult.recommendation}
            </Text>
          </View>
        </View>

        {/* Bảng Đối Đầu Song Song 2 Cột (Side-by-Side Matrix) */}
        <View style={styles.matrixRow}>
          {renderResultColumn(
            "A",
            battleResult.sideA,
            battleResult.winner === "A"
          )}
          {renderResultColumn(
            "B",
            battleResult.sideB,
            battleResult.winner === "B"
          )}
        </View>

        {/* Nếu CẢ 2 MÓN TRÊN BÀN CÂN ĐỀU ĐỎ -> Gợi ý ngay món thứ 3 an toàn (Smart Swap)! */}
        {battleResult.winner === "BOTH_UNSAFE" && (
          <SmartSwapSection
            swaps={getSmartSwapRecommendations({
              currentAnalysis: battleResult.sideA.analysis,
              profiles:
                selectedTarget === "ALL_FAMILY"
                  ? profiles
                  : profiles.filter((p) => p.id === selectedTarget),
              shopeeAffiliateId,
              lazadaAffiliateId,
              maxItems: 3,
            })}
            isRedAlert
          />
        )}

        <Pressable
          onPress={() => {
            onClearBattleResult();
            onChangeSlotA(null);
            onChangeSlotB(null);
          }}
          style={styles.newBattleBottomBtn}
        >
          <Ionicons name="scale-outline" size={19} color="#ffffff" />
          <Text style={styles.newBattleBottomText}>
            So Sánh Cặp Sản Phẩm Mới
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  // ================= MÀN HÌNH THIẾT LẬP BÀN CÂN (CHỤP A -> B) =================
  const readyToBattle = Boolean(slotA && slotB);

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Đối tượng cần bảo vệ */}
        <View style={styles.card}>
          <Text style={styles.stepTag}>CHẾ ĐỘ ĐẶT LÊN BÀN CÂN ⚖️</Text>
          <Text style={styles.cardHeading}>
            So sánh 2 sản phẩm cùng loại cho ai?
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
          >
            {profiles.length > 1 && (
              <Pressable
                disabled={isComparing}
                onPress={() => onSelectTarget("ALL_FAMILY")}
                style={[
                  styles.targetChip,
                  selectedTarget === "ALL_FAMILY" && styles.targetChipFamilyOn,
                ]}
              >
                <Ionicons
                  name="people"
                  size={15}
                  color={
                    selectedTarget === "ALL_FAMILY" ? "#ffffff" : "#4338ca"
                  }
                />
                <Text
                  style={[
                    styles.targetChipText,
                    selectedTarget === "ALL_FAMILY" && { color: "#ffffff" },
                  ]}
                >
                  Cả nhà ({profiles.length})
                </Text>
              </Pressable>
            )}

            {profiles.map((p) => {
              const on = selectedTarget === p.id;
              return (
                <Pressable
                  key={p.id}
                  disabled={isComparing}
                  onPress={() => onSelectTarget(p.id)}
                  style={[styles.targetChip, on && styles.targetChipOn]}
                >
                  <Text>{p.avatar || "🧑"}</Text>
                  <Text
                    style={[styles.targetChipText, on && { color: "#ffffff" }]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Nút Chụp Liên Tiếp 2 Bao Bì (A -> B) trong 1 lần mở Camera */}
        <Pressable
          disabled={isComparing}
          onPress={() =>
            openDualOrSingleCamera(slotA && !slotB ? "B" : "A_THEN_B")
          }
          style={styles.dualShotBannerBtn}
        >
          <View style={styles.dualShotIconBox}>
            <Ionicons name="camera" size={24} color="#ffffff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dualShotTitle}>
              {slotA && !slotB
                ? "Chụp Tiếp Bao Bì Món B Bên Cạnh"
                : "Chụp Liên Tiếp 2 Bao Bì (Món A → Món B)"}
            </Text>
            <Text style={styles.dualShotSub}>
              {slotA && !slotB
                ? "Món A đã ghim sẵn — chỉ cần chụp thêm Món B để phân thắng bại!"
                : "Mở Camera 1 lần, chụp nhãn hộp thứ 1 rồi lia sang hộp thứ 2 trên kệ"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#ffffff" />
        </Pressable>

        {/* Hai Ô Sản Phẩm A VS Sản Phẩm B đặt cạnh nhau */}
        <View style={styles.vsArenaWrap}>
          <View style={styles.slotsRow}>
            {renderSlotSetupCard("A", slotA, () => onChangeSlotA(null))}
            {renderSlotSetupCard("B", slotB, () => onChangeSlotB(null))}
          </View>

          <View style={styles.vsCenterBadge}>
            <Text style={styles.vsCenterText}>VS</Text>
          </View>
        </View>

        {/* Nút Bắt Đầu Phân Xử / Đang Phân Tích */}
        {isComparing ? (
          <View style={styles.comparingBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.comparingStatusText}>
              {statusMessage ||
                "Đang đặt 2 sản phẩm lên bàn cân đối chiếu..."}{" "}
              {(elapsedTenths / 10).toFixed(1)}s
            </Text>
            <Pressable
              onPress={onCancelCompare}
              style={styles.cancelCompareBtn}
            >
              <Ionicons name="stop-circle-outline" size={18} color="#be123c" />
              <Text style={styles.cancelCompareText}>Hủy đối chiếu</Text>
            </Pressable>
          </View>
        ) : (
          readyToBattle &&
          slotA &&
          slotB && (
            <Pressable
              onPress={() => onStartCompare(slotA, slotB)}
              style={styles.launchBattleBtn}
            >
              <Ionicons name="scale" size={21} color="#ffffff" />
              <Text style={styles.launchBattleText}>
                Đặt Lên Bàn Cân Chấm Điểm Ngay!
              </Text>
            </Pressable>
          )
        )}

        {/* 3 Cặp Đấu Mẫu Thực Tế (1 chạm chạy ngay kể cả Offline/chưa có Key) */}
        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="flash" size={17} color="#059669" />
            <Text style={styles.cardHeading}>
              Thử Nhanh 3 Cặp Đấu Điển Hình Tại Siêu Thị
            </Text>
          </View>
          <Text style={styles.presetSubHint}>
            Chạm vào từng cặp sản phẩm dưới đây để xem AI chấm điểm và chọn món an toàn hơn ngay lập tức:
          </Text>

          <View style={{ gap: 9 }}>
            {PRESET_BATTLE_PAIRS.map((pair) => (
              <Pressable
                key={pair.id}
                disabled={isComparing}
                onPress={() => handleSelectPresetPair(pair)}
                style={styles.presetPairCard}
              >
                <View style={styles.presetEmojiCircle}>
                  <Text style={{ fontSize: 22 }}>{pair.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.presetPairTitle}>{pair.title}</Text>
                  <Text style={styles.presetPairSub}>{pair.subtitle}</Text>
                </View>
                <Ionicons name="play-circle" size={24} color="#059669" />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Modal Kính Ngắm Camera Chụp Đôi Liên Tiếp (Bước 1/2: Món A -> Bước 2/2: Món B) */}
      <Modal
        visible={cameraOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setCameraOpen(false)}
      >
        <View style={styles.camRoot}>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchEnabled}
          />

          <View style={styles.camOverlay}>
            <View style={styles.camTopBar}>
              <Pressable
                onPress={() => {
                  setTorchEnabled(false);
                  setCameraOpen(false);
                }}
                style={styles.camRoundBtn}
              >
                <Ionicons name="close" size={24} color="#ffffff" />
              </Pressable>

              <View
                style={[
                  styles.stepBannerPill,
                  {
                    backgroundColor:
                      currentShotSide === "A" ? "#059669" : "#4f46e5",
                  },
                ]}
              >
                <Text style={styles.stepBannerText}>
                  {capturePlan === "A_THEN_B"
                    ? currentShotSide === "A"
                      ? "BƯỚC 1/2 • CHỤP NHÃN MÓN A"
                      : "BƯỚC 2/2 • CHỤP TIẾP MÓN B"
                    : `CHỤP BẢNG THÀNH PHẦN MÓN ${currentShotSide}`}
                </Text>
              </View>

              <Pressable
                onPress={() => setTorchEnabled((v) => !v)}
                style={[
                  styles.camRoundBtn,
                  torchEnabled && { backgroundColor: "#f59e0b" },
                ]}
              >
                <Ionicons
                  name={torchEnabled ? "flash" : "flash-off"}
                  size={20}
                  color="#ffffff"
                />
              </Pressable>
            </View>

            <View style={{ alignItems: "center", gap: 12 }}>
              {capturePlan === "A_THEN_B" &&
                currentShotSide === "B" &&
                slotA?.previewUri && (
                  <View style={styles.lockedAThumbBanner}>
                    <Image
                      source={{ uri: slotA.previewUri }}
                      style={styles.lockedAThumbImg}
                    />
                    <Text style={styles.lockedAThumbText}>
                      ✓ Đã lưu Món A! Giờ hãy lia sang chụp nhãn Món B kế bên
                    </Text>
                  </View>
                )}

              <View style={styles.camFrameBox} />
            </View>

            <View style={styles.camBottomBar}>
              <View style={{ width: 60 }} />
              <Pressable
                disabled={isProcessingShot}
                onPress={handleShutterPress}
                style={styles.shutterRing}
              >
                {isProcessingShot ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <View
                    style={[
                      styles.shutterCore,
                      {
                        backgroundColor:
                          currentShotSide === "A" ? "#10b981" : "#6366f1",
                      },
                    ]}
                  />
                )}
              </Pressable>
              <View style={{ width: 60 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal chọn từ Kho SP Việt Nam / Dán chữ cho từng bên A hoặc B */}
      <TextIngredientsModal
        visible={textModalSide !== null}
        hasApiKey={hasApiKey}
        onClose={() => setTextModalSide(null)}
        onSubmitText={({ productName, productCategory, ingredientsText }) => {
          if (!textModalSide) return;
          const built: BattleSlotInput = {
            id: `txt_${Date.now()}`,
            sourceType: "text",
            labelHint: productName,
            productCategory,
            ingredientsText,
          };
          onClearBattleResult();
          if (textModalSide === "A") onChangeSlotA(built);
          else onChangeSlotB(built);
        }}
        onSubmitBarcodeManual={() => {
          Alert.alert(
            "Mẹo nhỏ",
            "Để chọn sản phẩm có sẵn cho Bàn Cân, bạn hãy chọn ngay trong tab 'Kho SP Việt Nam' hoặc dán thành phần nhé!"
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  stepTag: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#059669",
    letterSpacing: 0.6,
  },
  cardHeading: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  targetChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  targetChipOn: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  targetChipFamilyOn: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  targetChipText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  dualShotBannerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#0f172a",
    borderRadius: 22,
    padding: 16,
  },
  dualShotIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  dualShotTitle: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "800",
  },
  dualShotSub: {
    color: "#94a3b8",
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  vsArenaWrap: {
    position: "relative",
    justifyContent: "center",
  },
  slotsRow: {
    flexDirection: "row",
    gap: 10,
  },
  vsCenterBadge: {
    position: "absolute",
    alignSelf: "center",
    top: "44%",
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#0f172a",
    borderWidth: 2.5,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  vsCenterText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "900",
  },
  slotCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  slotCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  slotTagPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  slotTagText: {
    fontSize: 11,
    fontWeight: "900",
  },
  emptySlotBody: {
    gap: 8,
    paddingVertical: 4,
  },
  slotPrimaryCamBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 13,
    borderRadius: 13,
  },
  slotPrimaryCamText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  slotSecondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  slotSecondaryText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#334155",
  },
  filledSlotBody: {
    alignItems: "center",
    gap: 7,
  },
  slotPreviewImg: {
    width: "100%",
    height: 98,
    borderRadius: 12,
    backgroundColor: "#0f172a",
  },
  slotTextBadgeBox: {
    width: "100%",
    height: 82,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  slotProductTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  slotSourceSub: {
    fontSize: 10.5,
    color: "#64748b",
  },
  slotMiniReplaceRow: {
    flexDirection: "row",
    gap: 6,
    width: "100%",
    marginTop: 2,
  },
  miniReplaceBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: "#f1f5f9",
  },
  miniReplaceText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },
  launchBattleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: "#059669",
    paddingVertical: 16,
    borderRadius: 18,
  },
  launchBattleText: {
    color: "#ffffff",
    fontSize: 15.5,
    fontWeight: "900",
  },
  comparingBox: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    alignItems: "center",
    gap: 11,
  },
  comparingStatusText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  cancelCompareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fda4af",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  cancelCompareText: {
    color: "#be123c",
    fontSize: 12.5,
    fontWeight: "800",
  },
  presetSubHint: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 17,
    marginTop: -4,
  },
  presetPairCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  presetEmojiCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#ecfdf5",
    alignItems: "center",
    justifyContent: "center",
  },
  presetPairTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
  },
  presetPairSub: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  // Result View Styles
  topResultBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backToSetupBtn: {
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
  backToSetupText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  timePill: {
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
  timePillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#475569",
  },
  sharePill: {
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
  sharePillText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#059669",
  },
  verdictHeroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  verdictBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  verdictSubLabel: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  verdictHeadline: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
  },
  verdictReasonText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "600",
    lineHeight: 20,
  },
  verdictTipBox: {
    backgroundColor: "rgba(0,0,0,0.2)",
    borderRadius: 14,
    padding: 11,
  },
  verdictTipText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "600",
    lineHeight: 18,
  },
  matrixRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "stretch",
  },
  resultCol: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 12,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    gap: 9,
    justifyContent: "space-between",
  },
  resultColWinner: {
    borderColor: "#059669",
    borderWidth: 2.5,
    backgroundColor: "#f0fdf4",
  },
  resultColDanger: {
    borderColor: "#fecdd3",
    backgroundColor: "#fffbfa",
  },
  winnerCrownPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "#059669",
    paddingVertical: 5,
    borderRadius: 999,
  },
  winnerCrownText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "900",
  },
  normalSideHeaderPill: {
    alignItems: "center",
    backgroundColor: "#f1f5f9",
    paddingVertical: 5,
    borderRadius: 999,
  },
  normalSideHeaderText: {
    color: "#475569",
    fontSize: 10.5,
    fontWeight: "800",
  },
  resultColThumb: {
    width: "100%",
    height: 76,
    borderRadius: 11,
    backgroundColor: "#e2e8f0",
  },
  resultColTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
    minHeight: 36,
  },
  scoreBlock: {
    gap: 4,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
  },
  scoreBigNum: {
    fontSize: 24,
    fontWeight: "900",
  },
  scoreOutOf: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "700",
  },
  scoreTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "#e2e8f0",
    overflow: "hidden",
  },
  scoreFill: {
    height: "100%",
    borderRadius: 999,
  },
  colStatusBadge: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  colStatusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  perMemberMiniList: {
    backgroundColor: "rgba(255,255,255,0.8)",
    borderRadius: 10,
    padding: 7,
    gap: 4,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  perMemberMiniRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  perMemberMiniName: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: "600",
    color: "#334155",
  },
  colSection: {
    gap: 3,
  },
  colSectionLabel: {
    fontSize: 9.5,
    fontWeight: "800",
    color: "#94a3b8",
  },
  zeroConflictText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#059669",
  },
  conflictBullet: {
    fontSize: 11,
    fontWeight: "700",
    color: "#be123c",
    lineHeight: 15,
  },
  goodBullet: {
    fontSize: 11,
    fontWeight: "600",
    color: "#047857",
    lineHeight: 15,
  },
  inspectDetailBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  inspectDetailBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#059669",
  },
  newBattleBottomBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#0f172a",
    paddingVertical: 15,
    borderRadius: 16,
  },
  newBattleBottomText: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "800",
  },
  // Camera Styles
  camRoot: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "space-between",
    paddingTop: 54,
    paddingBottom: 42,
    paddingHorizontal: 20,
  },
  camTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  camRoundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(15,23,42,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepBannerPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  stepBannerText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900",
  },
  lockedAThumbBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "rgba(15,23,42,0.88)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#34d399",
  },
  lockedAThumbImg: {
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  lockedAThumbText: {
    color: "#ecfdf5",
    fontSize: 11.5,
    fontWeight: "700",
    flex: 1,
  },
  camFrameBox: {
    width: "100%",
    height: 255,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.6)",
  },
  camBottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shutterRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterCore: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
});
