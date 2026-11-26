import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import {
  MenuScanResponse,
  ScanStatus,
  TargetSelection,
  TravelLanguageCode,
  UserProfile,
} from "../types/safescan";
import {
  buildChefAllergyCard,
  SAMPLE_RESTAURANT_MENUS,
} from "../lib/menuTravelService";

interface MenuTravelScreenProps {
  profiles: UserProfile[];
  selectedTarget: TargetSelection;
  onSelectTarget: (target: TargetSelection) => void;
  hasApiKey: boolean;
  isScanningMenu: boolean;
  statusMessage?: string | null;
  menuResult: MenuScanResponse | null;
  onClearMenuResult: () => void;
  onScanMenuPhotoBase64: (base64Data: string) => void;
  onSearchDishOrSample: (params: {
    queryText?: string;
    sampleMenuId?: string;
  }) => void;
  onCancelMenuScan: () => void;
}

type DishFilter = "ALL" | ScanStatus;

const LANGUAGE_TABS: Array<{
  code: TravelLanguageCode;
  flag: string;
  shortLabel: string;
}> = [
  { code: "th", flag: "🇹🇭", shortLabel: "Thái" },
  { code: "ja", flag: "🇯🇵", shortLabel: "Nhật" },
  { code: "ko", flag: "🇰🇷", shortLabel: "Hàn" },
  { code: "zh", flag: "🇨🇳", shortLabel: "Trung" },
  { code: "en", flag: "🇬🇧", shortLabel: "Anh" },
];

const DISH_STATUS_STYLE: Record<
  ScanStatus,
  { badgeText: string; bg: string; text: string; border: string }
> = {
  GREEN: {
    badgeText: "🟢 GỌI AN TOÀN",
    bg: "#d1fae5",
    text: "#065f46",
    border: "#6ee7b7",
  },
  YELLOW: {
    badgeText: "🟡 CẦN DẶN BẾP",
    bg: "#fef3c7",
    text: "#92400e",
    border: "#fcd34d",
  },
  RED: {
    badgeText: "🔴 NÊN TRÁNH GỌI",
    bg: "#ffe4e6",
    text: "#9f1239",
    border: "#fda4af",
  },
};

export default function MenuTravelScreen({
  profiles,
  selectedTarget,
  onSelectTarget,
  hasApiKey,
  isScanningMenu,
  statusMessage,
  menuResult,
  onClearMenuResult,
  onScanMenuPhotoBase64,
  onSearchDishOrSample,
  onCancelMenuScan,
}: MenuTravelScreenProps) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [dishQuery, setDishQuery] = useState("");
  const [dishFilter, setDishFilter] = useState<DishFilter>("ALL");

  const [chefCardOpen, setChefCardOpen] = useState(false);
  const [chefLang, setChefLang] = useState<TravelLanguageCode>("ja");
  const [elapsedTenths, setElapsedTenths] = useState(0);

  useEffect(() => {
    if (!isScanningMenu) {
      setElapsedTenths(0);
      return;
    }
    const timer = setInterval(() => setElapsedTenths((t) => t + 1), 100);
    return () => clearInterval(timer);
  }, [isScanningMenu]);

  useEffect(() => {
    setDishFilter("ALL");
  }, [menuResult]);

  const activeProfiles = useMemo(() => {
    if (selectedTarget === "ALL_FAMILY") return profiles;
    const found = profiles.find((p) => p.id === selectedTarget);
    return found ? [found] : profiles;
  }, [profiles, selectedTarget]);

  const chefCard = useMemo(
    () => buildChefAllergyCard(activeProfiles, chefLang),
    [activeProfiles, chefLang]
  );

  const getAvatar = (profileId: string) =>
    profiles.find((p) => p.id === profileId)?.avatar || "🧑";

  const compressMenuImage = async (
    uri: string,
    width?: number
  ): Promise<string> => {
    const ops = width && width > 1400 ? [{ resize: { width: 1400 } }] : [];
    const manipulated = await ImageManipulator.manipulateAsync(uri, ops, {
      compress: 0.84,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    return manipulated.base64 || "";
  };

  const handleOpenMenuCamera = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        Alert.alert(
          "Cần quyền Camera",
          "Vui lòng cho phép sử dụng Camera để chụp trang thực đơn nhà hàng."
        );
        return;
      }
    }
    setTorchEnabled(false);
    setCameraOpen(true);
  };

  const handleSnapMenuPhoto = async () => {
    if (!cameraRef.current) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.88 });
      setCameraOpen(false);
      setTorchEnabled(false);
      if (photo?.uri) {
        const b64 = await compressMenuImage(photo.uri, photo.width);
        onScanMenuPhotoBase64(b64);
      }
    } catch {
      Alert.alert("Lỗi chụp ảnh", "Không thể chụp trang thực đơn, vui lòng thử lại.");
    }
  };

  const handlePickMenuGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Cần quyền Thư viện", "Vui lòng cho phép chọn ảnh thực đơn.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      const b64 = await compressMenuImage(asset.uri, asset.width);
      onScanMenuPhotoBase64(b64);
    }
  };

  const handleShareChefCard = async () => {
    const msg = [
      `${chefCard.flag} ${chefCard.headlineNative}`,
      ...chefCard.itemsNative.map((line) => `• ${line}`),
      chefCard.closingNative,
    ].join("\n");
    try {
      await Share.share({ message: msg });
    } catch {
      // ignore
    }
  };

  // ================= MODAL THẺ ĐƯA CHO NHÂN VIÊN / ĐẦU BẾP XEM =================
  const renderChefAllergyModal = () => (
    <Modal
      visible={chefCardOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setChefCardOpen(false)}
    >
      <View style={styles.chefModalRoot}>
        <View style={styles.chefModalHeader}>
          <Text style={styles.chefModalHeaderTitle}>
            🗣️ Thẻ Đưa Cho Phục Vụ / Đầu Bếp
          </Text>
          <Pressable onPress={() => setChefCardOpen(false)}>
            <Ionicons name="close-circle" size={26} color="#64748b" />
          </Pressable>
        </View>

        {/* Thanh chọn Quốc gia / Ngôn ngữ */}
        <View style={styles.langTabsRow}>
          {LANGUAGE_TABS.map((t) => {
            const active = chefLang === t.code;
            return (
              <Pressable
                key={t.code}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setChefLang(t.code);
                }}
                style={[styles.langTabBtn, active && styles.langTabBtnActive]}
              >
                <Text style={{ fontSize: 16 }}>{t.flag}</Text>
                <Text
                  style={[
                    styles.langTabText,
                    active && styles.langTabTextActive,
                  ]}
                >
                  {t.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.chefScrollBody}>
          {/* Tấm thẻ chữ lớn tương phản cao để nhân viên nhà hàng đọc ngay */}
          <View style={styles.chefDisplayCard}>
            <View style={styles.chefWarningBanner}>
              <Ionicons name="warning" size={22} color="#ffffff" />
              <Text style={styles.chefWarningBannerText}>
                ALLERGY & DIETARY ALERT {chefCard.flag}
              </Text>
            </View>

            <Text style={styles.chefNativeHeadline}>
              {chefCard.headlineNative}
            </Text>

            <View style={styles.chefItemsList}>
              {chefCard.itemsNative.map((line, i) => (
                <View key={`${i}-${line}`} style={styles.chefItemRow}>
                  <Text style={styles.chefStopIcon}>⛔</Text>
                  <Text style={styles.chefItemNativeText}>{line}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.chefClosingText}>{chefCard.closingNative}</Text>
          </View>

          <View style={styles.viMeaningBox}>
            <Text style={styles.viMeaningLabel}>
              Nội dung tiếng Việt đang hiển thị trên thẻ ({activeProfiles.length}{" "}
              người):
            </Text>
            <Text style={styles.viMeaningText}>
              {chefCard.vietnamesePreview}
            </Text>
          </View>

          <Pressable
            onPress={handleShareChefCard}
            style={styles.shareChefCardBtn}
          >
            <Ionicons name="share-social-outline" size={18} color="#ffffff" />
            <Text style={styles.shareChefCardBtnText}>
              Chia sẻ / Sao chép nội dung thẻ này
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );

  // ================= MÀN HÌNH KẾT QUẢ PHÂN TÍCH TRANG THỰC ĐƠN =================
  if (menuResult) {
    if (!menuResult.is_readable) {
      return (
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.unreadableCard}>
            <Ionicons name="warning" size={38} color="#d97706" />
            <Text style={styles.unreadableTitle}>
              Chưa Đọc Rõ Chữ Trên Trang Thực Đơn
            </Text>
            <Text style={styles.unreadableDesc}>
              {menuResult.unreadable_reason}
            </Text>
            <Pressable
              onPress={onClearMenuResult}
              style={styles.primaryActionBtn}
            >
              <Ionicons name="camera" size={18} color="#ffffff" />
              <Text style={styles.primaryActionBtnText}>Chụp Lại Thực Đơn</Text>
            </Pressable>
          </View>
          {renderChefAllergyModal()}
        </ScrollView>
      );
    }

    const allDishes = menuResult.dishes || [];
    const greenCount = allDishes.filter(
      (d) => d.overall_status === "GREEN"
    ).length;
    const yellowCount = allDishes.filter(
      (d) => d.overall_status === "YELLOW"
    ).length;
    const redCount = allDishes.filter((d) => d.overall_status === "RED").length;

    const visibleDishes =
      dishFilter === "ALL"
        ? allDishes
        : allDishes.filter((d) => d.overall_status === dishFilter);

    return (
      <>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.resultTopRow}>
            <Pressable
              onPress={onClearMenuResult}
              style={styles.backMenuBtn}
            >
              <Ionicons name="arrow-back" size={16} color="#334155" />
              <Text style={styles.backMenuText}>Quét trang khác</Text>
            </Pressable>

            <Pressable
              onPress={() => setChefCardOpen(true)}
              style={styles.chefTopPillBtn}
            >
              <Text style={{ fontSize: 13 }}>🗣️🇯🇵🇹🇭</Text>
              <Text style={styles.chefTopPillText}>Thẻ Đưa Đầu Bếp</Text>
            </Pressable>
          </View>

          {/* Tổng quan trang Thực đơn */}
          <View style={styles.menuOverviewCard}>
            <Text style={styles.cuisineTagText}>
              {menuResult.restaurant_cuisine}
            </Text>
            <Text style={styles.menuOverviewTitle}>
              Tìm thấy {allDishes.length} món — Có {greenCount} món gọi ăn an toàn!
            </Text>

            <View style={styles.filterPillsWrap}>
              {(
                [
                  { key: "ALL", label: `Tất cả (${allDishes.length})` },
                  { key: "GREEN", label: `🟢 Nên gọi (${greenCount})` },
                  { key: "YELLOW", label: `🟡 Dặn bếp (${yellowCount})` },
                  { key: "RED", label: `🔴 Tránh gọi (${redCount})` },
                ] as Array<{ key: DishFilter; label: string }>
              ).map((f) => {
                const active = dishFilter === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setDishFilter(f.key)}
                    style={[
                      styles.dishFilterChip,
                      active && styles.dishFilterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dishFilterText,
                        active && styles.dishFilterTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Danh sách từng Món Ăn kèm Nguy Cơ Công Thức Ẩn */}
          {visibleDishes.map((dish) => {
            const st = DISH_STATUS_STYLE[dish.overall_status];
            return (
              <View
                key={dish.id}
                style={[styles.dishCard, { borderColor: st.border }]}
              >
                <View style={styles.dishHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dishOriginalName}>
                      {dish.original_name}
                    </Text>
                    <Text style={styles.dishViName}>{dish.vietnamese_name}</Text>
                  </View>

                  <View
                    style={[styles.dishStatusBadge, { backgroundColor: st.bg }]}
                  >
                    <Text style={[styles.dishStatusText, { color: st.text }]}>
                      {st.badgeText}
                    </Text>
                  </View>
                </View>

                {Boolean(dish.description_vi) && (
                  <Text style={styles.dishDescText}>{dish.description_vi}</Text>
                )}

                {/* Nguy cơ nguyên liệu ẩn theo công thức nấu truyền thống */}
                {dish.hidden_risks.length > 0 && (
                  <View style={styles.hiddenRiskBox}>
                    <Text style={styles.hiddenRiskHeading}>
                      🕵️ NGUYÊN LIỆU ẨN TRONG CÔNG THỨC NẤU:
                    </Text>
                    {dish.hidden_risks.map((risk, idx) => (
                      <Text key={`${dish.id}-r-${idx}`} style={styles.hiddenRiskBullet}>
                        • {risk}
                      </Text>
                    ))}
                  </View>
                )}

                {/* Cảnh báo theo từng thành viên đi ăn cùng */}
                <View style={{ gap: 5 }}>
                  {dish.profile_warnings.map((pw) => (
                    <View key={pw.profile_id} style={styles.memberWarnRow}>
                      <Text style={{ fontSize: 14 }}>
                        {getAvatar(pw.profile_id)}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.memberWarnText}>
                          <Text style={{ fontWeight: "800" }}>
                            {pw.profile_name} (
                            {pw.status === "RED"
                              ? "ĐỎ"
                              : pw.status === "YELLOW"
                              ? "VÀNG"
                              : "XANH"}
                            ):{" "}
                          </Text>
                          {pw.reason}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>

                {/* Mẹo gọi món / Dặn đầu bếp */}
                <View style={styles.orderTipBox}>
                  <Text style={styles.orderTipText}>
                    💡 Mẹo gọi món: {dish.order_tip}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {renderChefAllergyModal()}
      </>
    );
  }

  // ================= MÀN HÌNH CHÍNH QUÉT THỰC ĐƠN & DU LỊCH =================
  return (
    <>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Chọn thành viên đi ăn cùng */}
        <View style={styles.card}>
          <Text style={styles.stepLabel}>THỰC ĐƠN NHÀ HÀNG & DU LỊCH ✈️</Text>
          <Text style={styles.cardTitle}>
            Hôm nay ai cùng đi ăn với bạn?
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
          >
            {profiles.length > 1 && (
              <Pressable
                disabled={isScanningMenu}
                onPress={() => onSelectTarget("ALL_FAMILY")}
                style={[
                  styles.targetPill,
                  selectedTarget === "ALL_FAMILY" && styles.targetPillFamilyOn,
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
                    styles.targetPillText,
                    selectedTarget === "ALL_FAMILY" && { color: "#ffffff" },
                  ]}
                >
                  Cả bàn ({profiles.length} người)
                </Text>
              </Pressable>
            )}

            {profiles.map((p) => {
              const on = selectedTarget === p.id;
              return (
                <Pressable
                  key={p.id}
                  disabled={isScanningMenu}
                  onPress={() => onSelectTarget(p.id)}
                  style={[styles.targetPill, on && styles.targetPillOn]}
                >
                  <Text>{p.avatar || "🧑"}</Text>
                  <Text
                    style={[styles.targetPillText, on && { color: "#ffffff" }]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Nút Tiện Ích Sống Còn Khi Du Lịch: Thẻ Đưa Cho Đầu Bếp 5 Ngôn Ngữ */}
        <Pressable
          onPress={() => setChefCardOpen(true)}
          style={styles.chefBannerBtn}
        >
          <View style={styles.chefBannerIcon}>
            <Text style={{ fontSize: 22 }}>🗣️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.chefBannerTitle}>
              Mở Thẻ Báo Dị Ứng Đưa Cho Phục Vụ Xem
            </Text>
            <Text style={styles.chefBannerSub}>
              Tự dịch hồ sơ của bạn sang Tiếng Thái 🇹🇭 • Nhật 🇯🇵 • Hàn 🇰🇷 • Trung 🇨🇳 • Anh 🇬🇧
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#ffffff" />
        </Pressable>

        {/* Đang phân tích */}
        {isScanningMenu && (
          <View style={styles.scanningBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.scanningTitle}>
              {statusMessage ||
                "AI đang dịch tên món & soi công thức nước xốt ẩn..."}{" "}
              {(elapsedTenths / 10).toFixed(1)}s
            </Text>
            <Pressable onPress={onCancelMenuScan} style={styles.cancelBtn}>
              <Ionicons name="stop-circle-outline" size={18} color="#be123c" />
              <Text style={styles.cancelBtnText}>Hủy phân tích</Text>
            </Pressable>
          </View>
        )}

        {/* Chụp Trang Menu hoặc Tìm tên món ăn ngoại quốc */}
        <View style={styles.card}>
          <Text style={styles.stepLabel}>CHỤP MENU HOẶC TRA TÊN MÓN NGOẠI</Text>
          <Text style={styles.cardTitle}>
            Phát hiện đậu phộng ẩn, rượu Mirin, bột mì súp kem, mắm tép...
          </Text>

          <View style={styles.camActionsRow}>
            <Pressable
              disabled={isScanningMenu}
              onPress={handleOpenMenuCamera}
              style={styles.primaryActionBtn}
            >
              <Ionicons name="camera" size={20} color="#ffffff" />
              <Text style={styles.primaryActionBtnText}>Chụp Trang Menu</Text>
            </Pressable>

            <Pressable
              disabled={isScanningMenu}
              onPress={handlePickMenuGallery}
              style={styles.galleryActionBtn}
            >
              <Ionicons name="images-outline" size={19} color="#0f172a" />
              <Text style={styles.galleryActionText}>Ảnh Menu</Text>
            </Pressable>
          </View>

          {/* Tìm nhanh tên món ăn Offline (Gado-gado, Teriyaki, Pad Thai, Kimchi...) */}
          <View style={styles.dishSearchRow}>
            <TextInput
              value={dishQuery}
              onChangeText={setDishQuery}
              onSubmitEditing={() => {
                if (dishQuery.trim()) {
                  onSearchDishOrSample({ queryText: dishQuery });
                }
              }}
              placeholder="Gõ tên món: Gado-gado, Pad Thai, Teriyaki, Kimchi, Súp kem..."
              placeholderTextColor="#94a3b8"
              returnKeyType="search"
              style={styles.dishSearchInput}
            />
            <Pressable
              disabled={!dishQuery.trim() || isScanningMenu}
              onPress={() => onSearchDishOrSample({ queryText: dishQuery })}
              style={[
                styles.dishSearchBtn,
                !dishQuery.trim() && { opacity: 0.45 },
              ]}
            >
              <Ionicons name="search" size={17} color="#ffffff" />
            </Pressable>
          </View>
        </View>

        {/* 4 Thực Đơn Nhà Hàng Mẫu Đa Quốc Gia (Thử 1 chạm Offline) */}
        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="earth" size={18} color="#059669" />
            <Text style={styles.cardTitle}>
              Thử Nhanh 4 Thực Đơn Du Lịch Nước Ngoài
            </Text>
          </View>
          <Text style={styles.sampleHintText}>
            {hasApiKey
              ? "Chạm để xem AI dịch thực đơn và bóc tách các gia vị nấu ẩn:"
              : "Hoạt động 100% Offline không cần API Key — chạm vào từng nhà hàng để trải nghiệm:"}
          </Text>

          <View style={{ gap: 9 }}>
            {SAMPLE_RESTAURANT_MENUS.map((menu) => (
              <Pressable
                key={menu.id}
                disabled={isScanningMenu}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                    () => {}
                  );
                  onSearchDishOrSample({ sampleMenuId: menu.id });
                }}
                style={styles.sampleMenuRow}
              >
                <View style={styles.flagCircle}>
                  <Text style={{ fontSize: 23 }}>{menu.flag}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sampleMenuTitle}>{menu.title}</Text>
                  <Text style={styles.sampleMenuSub}>{menu.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#059669" />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Modal Kính Ngắm Chụp Trang Thực Đơn */}
      <Modal
        visible={cameraOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setCameraOpen(false)}
      >
        <View style={styles.camModalRoot}>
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
              <View style={styles.camBannerPill}>
                <Text style={styles.camBannerText}>
                  CHỤP TRANG THỰC ĐƠN NHÀ HÀNG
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

            <View style={styles.menuFrameGuide} />

            <View style={{ alignItems: "center" }}>
              <Pressable
                onPress={handleSnapMenuPhoto}
                style={styles.shutterOuter}
              >
                <View style={styles.shutterInner} />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {renderChefAllergyModal()}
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
    gap: 11,
  },
  stepLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#059669",
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  targetPill: {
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
  targetPillOn: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  targetPillFamilyOn: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  targetPillText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  chefBannerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#0f172a",
    borderRadius: 22,
    padding: 15,
  },
  chefBannerIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  chefBannerTitle: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  chefBannerSub: {
    color: "#cbd5e1",
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  scanningBox: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    alignItems: "center",
    gap: 11,
  },
  scanningTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  cancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fda4af",
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
  },
  cancelBtnText: {
    color: "#be123c",
    fontSize: 12.5,
    fontWeight: "800",
  },
  camActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  primaryActionBtn: {
    flex: 1.35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#059669",
    paddingVertical: 14,
    borderRadius: 15,
  },
  primaryActionBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  galleryActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingVertical: 14,
    borderRadius: 15,
  },
  galleryActionText: {
    color: "#0f172a",
    fontSize: 13.5,
    fontWeight: "700",
  },
  dishSearchRow: {
    flexDirection: "row",
    gap: 8,
  },
  dishSearchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 13.5,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  dishSearchBtn: {
    width: 48,
    borderRadius: 14,
    backgroundColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center",
  },
  sampleHintText: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 17,
    marginTop: -4,
  },
  sampleMenuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  flagCircle: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  sampleMenuTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  sampleMenuSub: {
    fontSize: 11.5,
    color: "#64748b",
    marginTop: 2,
    lineHeight: 16,
  },
  // Result Styles
  unreadableCard: {
    backgroundColor: "#fffbeb",
    borderRadius: 22,
    padding: 22,
    borderWidth: 1.5,
    borderColor: "#fcd34d",
    alignItems: "center",
    gap: 12,
  },
  unreadableTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: "#0f172a",
    textAlign: "center",
  },
  unreadableDesc: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    lineHeight: 19,
  },
  resultTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backMenuBtn: {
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
  backMenuText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  chefTopPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0f172a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chefTopPillText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  menuOverviewCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  cuisineTagText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#059669",
  },
  menuOverviewTitle: {
    fontSize: 16.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  filterPillsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  dishFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  dishFilterChipActive: {
    backgroundColor: "#0f172a",
    borderColor: "#0f172a",
  },
  dishFilterText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#475569",
  },
  dishFilterTextActive: {
    color: "#ffffff",
  },
  dishCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 15,
    borderWidth: 1.5,
    gap: 10,
  },
  dishHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  dishOriginalName: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#64748b",
  },
  dishViName: {
    fontSize: 15.5,
    fontWeight: "900",
    color: "#0f172a",
    marginTop: 2,
  },
  dishStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dishStatusText: {
    fontSize: 10.5,
    fontWeight: "900",
  },
  dishDescText: {
    fontSize: 12.5,
    color: "#475569",
    lineHeight: 18,
  },
  hiddenRiskBox: {
    backgroundColor: "#fffbeb",
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: "#fde68a",
    gap: 4,
  },
  hiddenRiskHeading: {
    fontSize: 10.5,
    fontWeight: "900",
    color: "#92400e",
  },
  hiddenRiskBullet: {
    fontSize: 12,
    fontWeight: "600",
    color: "#78350f",
    lineHeight: 17,
  },
  memberWarnRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  memberWarnText: {
    fontSize: 12,
    color: "#334155",
    lineHeight: 17,
  },
  orderTipBox: {
    backgroundColor: "#f0fdf4",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  orderTipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#065f46",
    lineHeight: 17,
  },
  // Chef Modal Styles
  chefModalRoot: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  chefModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  chefModalHeaderTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#0f172a",
  },
  langTabsRow: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  langTabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
  },
  langTabBtnActive: {
    backgroundColor: "#059669",
  },
  langTabText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  langTabTextActive: {
    color: "#ffffff",
    fontWeight: "800",
  },
  chefScrollBody: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  chefDisplayCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 20,
    borderWidth: 2.5,
    borderColor: "#dc2626",
    gap: 14,
  },
  chefWarningBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#dc2626",
    paddingVertical: 10,
    borderRadius: 14,
  },
  chefWarningBannerText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  chefNativeHeadline: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
    lineHeight: 26,
  },
  chefItemsList: {
    gap: 10,
  },
  chefItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#fff1f2",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#fecdd3",
  },
  chefStopIcon: {
    fontSize: 18,
  },
  chefItemNativeText: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
    color: "#881337",
    lineHeight: 25,
  },
  chefClosingText: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#334155",
    lineHeight: 23,
  },
  viMeaningBox: {
    backgroundColor: "#f1f5f9",
    borderRadius: 16,
    padding: 13,
    gap: 4,
  },
  viMeaningLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#475569",
  },
  viMeaningText: {
    fontSize: 12.5,
    color: "#334155",
    lineHeight: 18,
  },
  shareChefCardBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#0f172a",
    paddingVertical: 14,
    borderRadius: 16,
  },
  shareChefCardBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  // Camera Modal
  camModalRoot: {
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
  camBannerPill: {
    backgroundColor: "#059669",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  camBannerText: {
    color: "#ffffff",
    fontSize: 11.5,
    fontWeight: "900",
  },
  menuFrameGuide: {
    width: "100%",
    height: 360,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.65)",
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "#10b981",
  },
});
