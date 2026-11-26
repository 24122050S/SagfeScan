import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { TargetSelection, UserProfile } from "../types/safescan";
import { DEMO_SAMPLES, DemoProductSample } from "../lib/presets";

export interface StitchFrameItem {
  previewUri: string;
  base64Data: string;
}

export interface CapturedMobileImage {
  previewUri: string;
  base64Data: string;
  thumbnailUri: string;
  isLowResolution: boolean;
  extraFrames?: StitchFrameItem[];
}

export interface PendingBarcodeContribution {
  barcode: string;
  isFormulaUpdate: boolean;
}

type CameraScanMode = "photo" | "stitch" | "barcode";

interface ScannerScreenProps {
  profiles: UserProfile[];
  selectedTarget: TargetSelection;
  onSelectTarget: (target: TargetSelection) => void;
  isAnalyzing: boolean;
  statusMessage?: string | null;
  hasApiKey: boolean;
  pendingBarcode?: PendingBarcodeContribution | null;
  onClearPendingBarcode?: () => void;
  onAnalyzePhoto: (image: CapturedMobileImage) => void;
  onBarcodeDetected: (barcode: string) => void;
  onOpenTextPasteModal: () => void;
  onCancelAnalyze: () => void;
  onRunDemoSample: (sample: DemoProductSample) => void;
  onSimulateBlurry: () => void;
  onOpenProfilesTab: () => void;
}

const STITCH_ANGLE_LABELS = [
  "Góc 1/3 • Mép trái bảng thành phần",
  "Góc 2/3 • Xoay thân chai chụp phần giữa",
  "Góc 3/3 • Xoay tiếp chụp mép phải",
];

export default function ScannerScreen({
  profiles,
  selectedTarget,
  onSelectTarget,
  isAnalyzing,
  statusMessage,
  hasApiKey,
  pendingBarcode,
  onClearPendingBarcode,
  onAnalyzePhoto,
  onBarcodeDetected,
  onOpenTextPasteModal,
  onCancelAnalyze,
  onRunDemoSample,
  onSimulateBlurry,
  onOpenProfilesTab,
}: ScannerScreenProps) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const barcodeLockRef = useRef(false);

  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraScanMode>("photo");
  const [torchEnabled, setTorchEnabled] = useState(false);

  // Các góc chụp tích lũy khi đang ở chế độ "Chai Tròn (Multi-Shot Stitch)"
  const [stitchDraftFrames, setStitchDraftFrames] = useState<
    CapturedMobileImage[]
  >([]);
  const [isSnappingFrame, setIsSnappingFrame] = useState(false);

  const [captured, setCaptured] = useState<CapturedMobileImage | null>(null);
  const [isPreparingImage, setIsPreparingImage] = useState(false);
  const [elapsedTenths, setElapsedTenths] = useState(0);

  const laserAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isAnalyzing) {
      laserAnim.stopAnimation();
      laserAnim.setValue(0);
      setElapsedTenths(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    const timer = setInterval(() => {
      setElapsedTenths((prev) => prev + 1);
    }, 100);

    return () => {
      loop.stop();
      clearInterval(timer);
    };
  }, [isAnalyzing, laserAnim]);

  const optimizeImageUri = async (
    uri: string,
    origWidth?: number,
    origHeight?: number
  ): Promise<CapturedMobileImage> => {
    setIsPreparingImage(true);
    try {
      const targetResize =
        origWidth && origWidth > 1280 ? [{ resize: { width: 1280 } }] : [];

      const optimized = await ImageManipulator.manipulateAsync(
        uri,
        targetResize,
        {
          compress: 0.82,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

      const thumb = await ImageManipulator.manipulateAsync(
        optimized.uri,
        [{ resize: { width: 260 } }],
        {
          compress: 0.6,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

      const isLowResolution =
        (origWidth !== undefined && origWidth < 320) ||
        (origHeight !== undefined && origHeight < 220);

      return {
        previewUri: optimized.uri,
        base64Data: optimized.base64 || "",
        thumbnailUri: thumb.base64
          ? `data:image/jpeg;base64,${thumb.base64}`
          : thumb.uri,
        isLowResolution,
      };
    } finally {
      setIsPreparingImage(false);
    }
  };

  const finalizeStitchFramesIntoCaptured = (frames: CapturedMobileImage[]) => {
    if (frames.length === 0) return;
    const [first, ...rest] = frames;
    setCaptured({
      ...first,
      extraFrames: rest.map((f) => ({
        previewUri: f.previewUri,
        base64Data: f.base64Data,
      })),
    });
  };

  const handleOpenCameraWithMode = async (mode: CameraScanMode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        Alert.alert(
          "Cần quyền truy cập Camera",
          "Vui lòng cấp quyền Camera trong phần Cài đặt của điện thoại để chụp nhãn hoặc quét mã vạch sản phẩm."
        );
        return;
      }
    }
    barcodeLockRef.current = false;
    if (mode === "stitch") {
      setStitchDraftFrames([]);
    }
    setCameraMode(mode);
    setTorchEnabled(false);
    setLiveCameraOpen(true);
  };

  const handleSnapFromLiveCamera = async () => {
    if (!cameraRef.current || isSnappingFrame) return;
    setIsSnappingFrame(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.86,
      });
      if (!photo?.uri) return;

      const processed = await optimizeImageUri(
        photo.uri,
        photo.width,
        photo.height
      );

      if (cameraMode === "stitch") {
        const nextFrames = [...stitchDraftFrames, processed];
        setStitchDraftFrames(nextFrames);
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});

        // Đủ 3 góc xoay quanh thân chai -> tự động đóng Camera và ghép dải phim!
        if (nextFrames.length >= 3) {
          setLiveCameraOpen(false);
          setTorchEnabled(false);
          finalizeStitchFramesIntoCaptured(nextFrames);
        }
      } else {
        setLiveCameraOpen(false);
        setTorchEnabled(false);
        setCaptured(processed);
      }
    } catch {
      Alert.alert(
        "Lỗi chụp ảnh",
        "Không thể chụp ảnh lúc này, vui lòng thử lại."
      );
    } finally {
      setIsSnappingFrame(false);
    }
  };

  const handleFinishTwoStitchFramesEarly = () => {
    if (stitchDraftFrames.length < 2) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setLiveCameraOpen(false);
    setTorchEnabled(false);
    finalizeStitchFramesIntoCaptured(stitchDraftFrames);
  };

  const handleBarcodeScannedInternal = ({ data }: { data: string }) => {
    if (cameraMode !== "barcode" || barcodeLockRef.current) return;
    const digits = (data || "").replace(/[^\d]/g, "").trim();
    if (digits.length < 7) return;

    barcodeLockRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setTorchEnabled(false);
    setLiveCameraOpen(false);
    onBarcodeDetected(digits);
  };

  const handlePickFromGallery = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Cần quyền Thư viện ảnh",
        "Vui lòng cho phép chọn ảnh từ thư viện để tải ảnh nhãn sản phẩm."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 3,
      quality: 0.9,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets.length > 0) {
      const processedFrames: CapturedMobileImage[] = [];
      for (const asset of result.assets.slice(0, 3)) {
        const p = await optimizeImageUri(asset.uri, asset.width, asset.height);
        processedFrames.push(p);
      }
      if (processedFrames.length === 1) {
        setCaptured(processedFrames[0]);
      } else {
        finalizeStitchFramesIntoCaptured(processedFrames);
      }
    }
  };

  const translateY = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 225],
  });

  const totalCapturedFrames = captured
    ? 1 + (captured.extraFrames?.length || 0)
    : 0;

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner Chế độ Đóng Góp / Cập Nhật Mã Vạch Cộng Đồng (Hybrid Barcode Cache) */}
        {pendingBarcode && (
          <View
            style={[
              styles.contributionBanner,
              pendingBarcode.isFormulaUpdate && styles.contributionUpdateBanner,
            ]}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.contributionTitle}>
                {pendingBarcode.isFormulaUpdate
                  ? `🔄 Cập nhật mẫu bao bì mới cho Mã ${pendingBarcode.barcode}`
                  : `🌟 Mã vạch mới ${pendingBarcode.barcode} — Đóng góp đầu tiên!`}
              </Text>
              <Text style={styles.contributionSub}>
                {pendingBarcode.isFormulaUpdate
                  ? "Hãy chụp bảng thành phần mới (phẳng hoặc ghép 2–3 góc chai tròn) để ghi đè phiên bản mới vào Kho Cộng Đồng."
                  : "Chụp nhãn sản phẩm này 1 lần duy nhất — từ lượt sau chỉ cần lướt mã vạch là đối chiếu dưới 0.3s với chi phí AI = 0đ!"}
              </Text>
            </View>
            {onClearPendingBarcode && (
              <Pressable onPress={onClearPendingBarcode} hitSlop={8}>
                <Ionicons name="close-circle" size={22} color="#065f46" />
              </Pressable>
            )}
          </View>
        )}

        {/* Bước 1: Chọn nhanh "Quét cho ai?" */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={styles.stepLabel}>BƯỚC 1 • QUÉT CHO AI?</Text>
              <Text style={styles.cardTitle}>Chọn người cần kiểm tra</Text>
            </View>
            <Pressable onPress={onOpenProfilesTab}>
              <Text style={styles.editLinkText}>
                Sửa hồ sơ ({profiles.length})
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.targetPillsRow}
          >
            {profiles.length > 1 && (
              <Pressable
                disabled={isAnalyzing}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSelectTarget("ALL_FAMILY");
                }}
                style={[
                  styles.targetPill,
                  styles.familyPill,
                  selectedTarget === "ALL_FAMILY" && styles.familyPillActive,
                ]}
              >
                <Ionicons
                  name="people"
                  size={16}
                  color={
                    selectedTarget === "ALL_FAMILY" ? "#ffffff" : "#4338ca"
                  }
                />
                <Text
                  style={[
                    styles.targetPillText,
                    {
                      color:
                        selectedTarget === "ALL_FAMILY" ? "#ffffff" : "#3730a3",
                    },
                  ]}
                >
                  Cả nhà ({profiles.length})
                </Text>
              </Pressable>
            )}

            {profiles.map((p) => {
              const active = selectedTarget === p.id;
              return (
                <Pressable
                  key={p.id}
                  disabled={isAnalyzing}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelectTarget(p.id);
                  }}
                  style={[
                    styles.targetPill,
                    active && styles.targetPillActive,
                  ]}
                >
                  <Text style={{ fontSize: 15 }}>{p.avatar || "🧑"}</Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.targetPillText,
                      active && styles.targetPillTextActive,
                    ]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Trạng thái đang tra cứu Mã Vạch / Dán chữ */}
        {isAnalyzing && !captured && (
          <View style={styles.standaloneAnalyzingCard}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.standaloneAnalyzingTitle}>
              {statusMessage || "Đang phân tích dữ liệu sản phẩm..."}{" "}
              {(elapsedTenths / 10).toFixed(1)}s
            </Text>
            <Pressable
              onPress={onCancelAnalyze}
              style={styles.cancelBottomBtn}
            >
              <Ionicons name="stop-circle-outline" size={18} color="#be123c" />
              <Text style={styles.cancelBottomBtnText}>Hủy lượt quét</Text>
            </Pressable>
          </View>
        )}

        {/* Bước 2: Camera Phẳng, Ghép Chai Tròn, Mã Vạch & Dán Chữ */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepLabel}>
                BƯỚC 2 • CHỤP PHẲNG, CHAI TRÒN HOẶC MÃ VẠCH
              </Text>
              <Text style={styles.cardTitle}>
                Đọc trọn cả vỏ hộp phẳng lẫn lọ thuốc, lon nước thân tròn
              </Text>
            </View>
            {captured && !isAnalyzing && (
              <Pressable
                onPress={() => setCaptured(null)}
                style={styles.resetImgBtn}
              >
                <Ionicons name="refresh" size={14} color="#475569" />
                <Text style={styles.resetImgBtnText}>Chụp mới</Text>
              </Pressable>
            )}
          </View>

          {isPreparingImage && (
            <View style={styles.preparingBox}>
              <ActivityIndicator size="small" color="#059669" />
              <Text style={styles.preparingText}>
                Đang tối ưu độ nét ảnh nhãn...
              </Text>
            </View>
          )}

          {!captured && !isPreparingImage && (
            <View style={styles.emptyCaptureBox}>
              <View style={styles.bigScanCircle}>
                <Ionicons name="scan" size={32} color="#ffffff" />
              </View>
              <Text style={styles.emptyCaptureTitle}>
                Chụp 1 ảnh phẳng, ghép 2–3 góc chai tròn hoặc lướt Mã Vạch 0.2s
              </Text>
              <Text style={styles.emptyCaptureDesc}>
                Mã vạch đã có trong Kho Cộng Đồng sẽ trả kết quả dưới 0.3 giây với chi phí AI bằng 0!
              </Text>

              <View style={styles.captureButtonsRow}>
                <Pressable
                  disabled={isAnalyzing}
                  onPress={() => handleOpenCameraWithMode("photo")}
                  style={styles.primaryCameraBtn}
                >
                  <Ionicons name="camera" size={19} color="#ffffff" />
                  <Text style={styles.primaryCameraBtnText}>Chụp Phẳng</Text>
                </Pressable>

                <Pressable
                  disabled={isAnalyzing}
                  onPress={() => handleOpenCameraWithMode("stitch")}
                  style={styles.stitchQuickBtn}
                >
                  <Ionicons name="sync-circle" size={19} color="#ffffff" />
                  <Text style={styles.stitchQuickBtnText}>
                    Chai Tròn (2-3 góc)
                  </Text>
                </Pressable>
              </View>

              <View style={styles.secondaryToolsRow}>
                <Pressable
                  disabled={isAnalyzing}
                  onPress={() => handleOpenCameraWithMode("barcode")}
                  style={styles.barcodeQuickBtn}
                >
                  <Ionicons name="barcode-outline" size={18} color="#1e1b4b" />
                  <Text style={styles.barcodeQuickBtnText}>Mã Vạch 0.2s</Text>
                </Pressable>

                <Pressable
                  disabled={isAnalyzing}
                  onPress={handlePickFromGallery}
                  style={styles.gallerySmallBtn}
                >
                  <Ionicons name="images-outline" size={17} color="#0f172a" />
                  <Text style={styles.gallerySmallText}>Thư Viện</Text>
                </Pressable>

                <Pressable
                  disabled={isAnalyzing}
                  onPress={onOpenTextPasteModal}
                  style={styles.pasteQuickBtn}
                >
                  <Ionicons
                    name="clipboard-outline"
                    size={17}
                    color="#065f46"
                  />
                  <Text style={styles.pasteQuickBtnText}>Offline</Text>
                </Pressable>
              </View>
            </View>
          )}

          {captured && (
            <View style={{ gap: 12 }}>
              {totalCapturedFrames > 1 && (
                <View style={styles.stitchInfoPill}>
                  <Ionicons name="layers" size={15} color="#4338ca" />
                  <Text style={styles.stitchInfoText}>
                    Multi-Shot Stitch: Đã ghép {totalCapturedFrames} góc xoay quanh thân chai → gửi 1 lượt duy nhất!
                  </Text>
                </View>
              )}

              <View style={styles.previewFrame}>
                <Image
                  source={{ uri: captured.previewUri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />

                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />

                {isAnalyzing && (
                  <View style={styles.analyzingOverlay}>
                    <Animated.View
                      style={[
                        styles.laserBeam,
                        { transform: [{ translateY }] },
                      ]}
                    />
                    <View style={styles.analyzingBadge}>
                      <ActivityIndicator size="small" color="#34d399" />
                      <Text style={styles.analyzingBadgeText}>
                        {statusMessage ||
                          (totalCapturedFrames > 1
                            ? `AI đang khâu nối ${totalCapturedFrames} góc nhãn cong...`
                            : "AI đang bóc tách nhãn...")}{" "}
                        {(elapsedTenths / 10).toFixed(1)}s
                      </Text>
                    </View>
                    <Pressable
                      onPress={onCancelAnalyze}
                      style={styles.cancelOverlayBtn}
                    >
                      <Ionicons name="close-circle" size={16} color="#fecdd3" />
                      <Text style={styles.cancelOverlayBtnText}>Hủy quét</Text>
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Dải phim thu nhỏ các góc chụp khi dùng Multi-Shot Stitch */}
              {captured.extraFrames && captured.extraFrames.length > 0 && (
                <View style={styles.filmstripRow}>
                  {[
                    { previewUri: captured.previewUri },
                    ...captured.extraFrames,
                  ].map((frame, idx) => (
                    <View key={`f-${idx}`} style={styles.filmstripItem}>
                      <Image
                        source={{ uri: frame.previewUri }}
                        style={styles.filmstripThumb}
                      />
                      <Text style={styles.filmstripCaption}>Góc {idx + 1}</Text>
                    </View>
                  ))}
                </View>
              )}

              {captured.isLowResolution && !isAnalyzing && (
                <View style={styles.lowResWarning}>
                  <Ionicons name="warning" size={18} color="#d97706" />
                  <Text style={styles.lowResWarningText}>
                    Ảnh có độ phân giải hơi thấp. Bạn nên chụp gần bảng chữ Ingredients hơn để AI không đọc sót.
                  </Text>
                </View>
              )}

              <View style={styles.captureButtonsRow}>
                {isAnalyzing ? (
                  <Pressable
                    onPress={onCancelAnalyze}
                    style={styles.cancelBottomBtn}
                  >
                    <Ionicons
                      name="stop-circle-outline"
                      size={20}
                      color="#be123c"
                    />
                    <Text style={styles.cancelBottomBtnText}>
                      Dừng / Hủy Lượt Quét Này
                    </Text>
                  </Pressable>
                ) : (
                  <>
                    <Pressable
                      onPress={() => onAnalyzePhoto(captured)}
                      style={styles.analyzeSubmitBtn}
                    >
                      <Ionicons name="sparkles" size={19} color="#ffffff" />
                      <Text style={styles.analyzeSubmitBtnText}>
                        {totalCapturedFrames > 1
                          ? `Ghép ${totalCapturedFrames} Góc & Phân Tích`
                          : pendingBarcode
                          ? `Phân Tích & Lưu Mã ${pendingBarcode.barcode}`
                          : "Gửi AI Phân Tích Ngay"}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        handleOpenCameraWithMode(
                          totalCapturedFrames > 1 ? "stitch" : "photo"
                        )
                      }
                      style={styles.retakeSmallBtn}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={20}
                        color="#334155"
                      />
                    </Pressable>
                  </>
                )}
              </View>
            </View>
          )}
        </View>

        {/* Bộ Nhãn Mẫu Thử Nhanh */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="flask" size={17} color="#059669" />
              <Text style={styles.cardTitle}>Thử Nhanh Bằng Nhãn Bao Bì Mẫu</Text>
            </View>
          </View>
          <Text style={styles.demoHelperText}>
            {hasApiKey
              ? "Chạm vào nhãn mẫu bên dưới để kiểm tra tốc độ cảnh báo:"
              : "Chưa cần nhập API Key — chạm vào từng sản phẩm mẫu để trải nghiệm ngay Đỏ / Vàng / Xanh:"}
          </Text>

          <View style={{ gap: 9 }}>
            {DEMO_SAMPLES.map((sample) => (
              <Pressable
                key={sample.id}
                disabled={isAnalyzing}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                    () => {}
                  );
                  onRunDemoSample(sample);
                }}
                style={styles.demoSampleRow}
              >
                <View
                  style={[
                    styles.demoEmojiBox,
                    { backgroundColor: `${sample.accentColor}18` },
                  ]}
                >
                  <Text style={{ fontSize: 22 }}>{sample.iconEmoji}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View
                    style={[
                      styles.demoMiniBadge,
                      { backgroundColor: sample.accentColor },
                    ]}
                  >
                    <Text style={styles.demoMiniBadgeText}>{sample.badge}</Text>
                  </View>
                  <Text style={styles.demoSampleTitle}>{sample.title}</Text>
                  <Text numberOfLines={1} style={styles.demoSampleSub}>
                    {sample.ingredientsText}
                  </Text>
                </View>

                <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
              </Pressable>
            ))}
          </View>

          <Pressable
            disabled={isAnalyzing}
            onPress={onSimulateBlurry}
            style={styles.blurTestBtn}
          >
            <Ionicons name="eye-off-outline" size={15} color="#64748b" />
            <Text style={styles.blurTestBtnText}>
              Mô phỏng tình huống ảnh chụp bị mờ / nghiêng
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Modal Kính Ngắm Camera 3 Chế Độ: Chụp Phẳng | Chai Tròn (2-3 góc) | Mã Vạch */}
      <Modal
        visible={liveCameraOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setLiveCameraOpen(false)}
      >
        <View style={styles.cameraModalContainer}>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchEnabled}
            barcodeScannerSettings={
              cameraMode === "barcode"
                ? {
                    barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
                  }
                : undefined
            }
            onBarcodeScanned={
              cameraMode === "barcode" ? handleBarcodeScannedInternal : undefined
            }
          />

          <View style={styles.cameraOverlay}>
            <View style={styles.cameraTopBar}>
              <Pressable
                onPress={() => {
                  setTorchEnabled(false);
                  setLiveCameraOpen(false);
                }}
                style={styles.cameraCircleBtn}
              >
                <Ionicons name="close" size={24} color="#ffffff" />
              </Pressable>

              {/* Thanh chuyển 3 chế độ ngay trên kính ngắm */}
              <View style={styles.modeSwitchContainer}>
                {(
                  [
                    { k: "photo", l: "Phẳng" },
                    { k: "stitch", l: "Chai Tròn" },
                    { k: "barcode", l: "Mã Vạch" },
                  ] as Array<{ k: CameraScanMode; l: string }>
                ).map((m) => (
                  <Pressable
                    key={m.k}
                    onPress={() => {
                      barcodeLockRef.current = false;
                      if (m.k === "stitch") setStitchDraftFrames([]);
                      setCameraMode(m.k);
                    }}
                    style={[
                      styles.modeSwitchBtn,
                      cameraMode === m.k && styles.modeSwitchBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeSwitchText,
                        cameraMode === m.k && styles.modeSwitchTextActive,
                      ]}
                    >
                      {m.l}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Pressable
                onPress={() => setTorchEnabled((v) => !v)}
                style={[
                  styles.cameraCircleBtn,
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

            {/* Khung ngắm trung tâm */}
            <View style={{ alignItems: "center", gap: 11 }}>
              {cameraMode === "stitch" && stitchDraftFrames.length > 0 && (
                <View style={styles.liveStitchStrip}>
                  {stitchDraftFrames.map((f, i) => (
                    <Image
                      key={`st-${i}`}
                      source={{ uri: f.previewUri }}
                      style={styles.liveStitchMiniThumb}
                    />
                  ))}
                  <Text style={styles.liveStitchProgressText}>
                    Đã lưu {stitchDraftFrames.length}/3 góc! Xoay nhẹ thân chai chụp tiếp...
                  </Text>
                </View>
              )}

              <View
                style={[
                  styles.viewfinderBox,
                  cameraMode === "barcode" && styles.viewfinderBarcodeBox,
                ]}
              >
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                {cameraMode === "barcode" && (
                  <View style={styles.barcodeRedLine} />
                )}
              </View>

              <View style={styles.cameraHintPill}>
                <Text style={styles.cameraHintText}>
                  {cameraMode === "barcode"
                    ? "Lướt mã vạch vào khung — khớp Cache Cộng Đồng trong < 0.3s!"
                    : cameraMode === "stitch"
                    ? STITCH_ANGLE_LABELS[
                        Math.min(2, stitchDraftFrames.length)
                      ]
                    : "Căn rõ mục Thành phần / Ingredients rồi nhấn nút chụp"}
                </Text>
              </View>
            </View>

            <View style={styles.cameraBottomBar}>
              <Pressable
                onPress={async () => {
                  setLiveCameraOpen(false);
                  await handlePickFromGallery();
                }}
                style={styles.cameraSideBtn}
              >
                <Ionicons name="images" size={22} color="#ffffff" />
                <Text style={styles.cameraSideBtnText}>Thư viện</Text>
              </Pressable>

              {cameraMode === "barcode" ? (
                <Pressable
                  onPress={() => {
                    setLiveCameraOpen(false);
                    onOpenTextPasteModal();
                  }}
                  style={styles.manualBarcodeFallbackBtn}
                >
                  <Ionicons name="keypad-outline" size={17} color="#ffffff" />
                  <Text style={styles.manualBarcodeFallbackText}>
                    Nhập mã số tay
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  disabled={isSnappingFrame}
                  onPress={handleSnapFromLiveCamera}
                  style={styles.shutterOuter}
                >
                  {isSnappingFrame ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <View
                      style={[
                        styles.shutterInner,
                        cameraMode === "stitch" && {
                          backgroundColor: "#6366f1",
                        },
                      ]}
                    />
                  )}
                </Pressable>
              )}

              {cameraMode === "stitch" && stitchDraftFrames.length >= 2 ? (
                <Pressable
                  onPress={handleFinishTwoStitchFramesEarly}
                  style={styles.finishStitchEarlyBtn}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
                  <Text style={styles.finishStitchEarlyText}>
                    Ghép ({stitchDraftFrames.length})
                  </Text>
                </Pressable>
              ) : (
                <View style={{ width: 64 }} />
              )}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  contributionBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#ecfdf5",
    borderWidth: 1.5,
    borderColor: "#34d399",
    borderRadius: 20,
    padding: 14,
  },
  contributionUpdateBanner: {
    backgroundColor: "#eef2ff",
    borderColor: "#818cf8",
  },
  contributionTitle: {
    fontSize: 13.5,
    fontWeight: "900",
    color: "#064e3b",
  },
  contributionSub: {
    fontSize: 11.5,
    color: "#047857",
    lineHeight: 16,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  standaloneAnalyzingCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    alignItems: "center",
    gap: 12,
  },
  standaloneAnalyzingTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  stepLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#059669",
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  editLinkText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#059669",
  },
  targetPillsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  targetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    maxWidth: 220,
  },
  targetPillActive: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  targetPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },
  targetPillTextActive: {
    color: "#ffffff",
  },
  familyPill: {
    backgroundColor: "#eef2ff",
    borderColor: "#c7d2fe",
  },
  familyPillActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  resetImgBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
  },
  resetImgBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  preparingBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 26,
  },
  preparingText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#059669",
  },
  emptyCaptureBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#a7f3d0",
    backgroundColor: "#f0fdf4",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    gap: 10,
  },
  bigScanCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCaptureTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  emptyCaptureDesc: {
    fontSize: 11.5,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 16,
  },
  captureButtonsRow: {
    flexDirection: "row",
    gap: 8,
    width: "100%",
    marginTop: 2,
  },
  primaryCameraBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#059669",
    paddingVertical: 13.5,
    borderRadius: 14,
  },
  primaryCameraBtnText: {
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "800",
  },
  stitchQuickBtn: {
    flex: 1.15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#4f46e5",
    paddingVertical: 13.5,
    borderRadius: 14,
  },
  stitchQuickBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  secondaryToolsRow: {
    flexDirection: "row",
    gap: 7,
    width: "100%",
  },
  barcodeQuickBtn: {
    flex: 1.15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingVertical: 11,
    borderRadius: 13,
  },
  barcodeQuickBtnText: {
    color: "#1e1b4b",
    fontSize: 12,
    fontWeight: "800",
  },
  gallerySmallBtn: {
    flex: 0.95,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingVertical: 11,
    borderRadius: 13,
  },
  gallerySmallText: {
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "700",
  },
  pasteQuickBtn: {
    flex: 0.9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#6ee7b7",
    paddingVertical: 11,
    borderRadius: 13,
  },
  pasteQuickBtnText: {
    color: "#065f46",
    fontSize: 12,
    fontWeight: "800",
  },
  stitchInfoPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  stitchInfoText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "700",
    color: "#3730a3",
  },
  previewFrame: {
    height: 240,
    borderRadius: 18,
    backgroundColor: "#0f172a",
    overflow: "hidden",
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  filmstripRow: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  filmstripItem: {
    alignItems: "center",
    gap: 3,
  },
  filmstripThumb: {
    width: 72,
    height: 54,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#6366f1",
    backgroundColor: "#0f172a",
  },
  filmstripCaption: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#4338ca",
  },
  corner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderColor: "#34d399",
  },
  cornerTL: {
    top: 14,
    left: 14,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: 14,
    right: 14,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  analyzingOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  laserBeam: {
    position: "absolute",
    top: 0,
    left: 12,
    right: 12,
    height: 3,
    backgroundColor: "#34d399",
    shadowColor: "#34d399",
    shadowOpacity: 0.95,
    shadowRadius: 10,
    elevation: 6,
  },
  analyzingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(15,23,42,0.9)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.5)",
  },
  analyzingBadgeText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "700",
    maxWidth: 240,
    textAlign: "center",
  },
  cancelOverlayBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(159,18,57,0.88)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  cancelOverlayBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  cancelBottomBtn: {
    flex: 1,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fda4af",
    paddingVertical: 13,
    borderRadius: 15,
  },
  cancelBottomBtnText: {
    color: "#be123c",
    fontSize: 13.5,
    fontWeight: "800",
  },
  lowResWarning: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    padding: 11,
    borderRadius: 13,
  },
  lowResWarningText: {
    flex: 1,
    fontSize: 12,
    color: "#92400e",
    lineHeight: 17,
  },
  analyzeSubmitBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 15,
    borderRadius: 16,
  },
  analyzeSubmitBtnText: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "800",
  },
  retakeSmallBtn: {
    width: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
  },
  demoHelperText: {
    fontSize: 12,
    color: "#64748b",
    marginTop: -4,
  },
  demoSampleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  demoEmojiBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  demoMiniBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    marginBottom: 3,
  },
  demoMiniBadgeText: {
    color: "#ffffff",
    fontSize: 9.5,
    fontWeight: "800",
  },
  demoSampleTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  demoSampleSub: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  blurTestBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 4,
  },
  blurTestBtnText: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "600",
  },
  cameraModalContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  cameraOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "space-between",
    paddingTop: 54,
    paddingBottom: 42,
    paddingHorizontal: 18,
  },
  cameraTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  cameraCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(15,23,42,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  modeSwitchContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(15,23,42,0.78)",
    borderRadius: 999,
    padding: 3,
  },
  modeSwitchBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: 999,
  },
  modeSwitchBtnActive: {
    backgroundColor: "#10b981",
  },
  modeSwitchText: {
    color: "#cbd5e1",
    fontSize: 11.5,
    fontWeight: "700",
  },
  modeSwitchTextActive: {
    color: "#ffffff",
    fontWeight: "800",
  },
  liveStitchStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(15,23,42,0.88)",
    borderWidth: 1,
    borderColor: "#818cf8",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
  },
  liveStitchMiniThumb: {
    width: 34,
    height: 34,
    borderRadius: 7,
  },
  liveStitchProgressText: {
    color: "#e0e7ff",
    fontSize: 11.5,
    fontWeight: "700",
    maxWidth: 190,
  },
  cameraHintPill: {
    backgroundColor: "rgba(15,23,42,0.8)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  cameraHintText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  viewfinderBox: {
    width: "100%",
    height: 250,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    backgroundColor: "rgba(255,255,255,0.03)",
    position: "relative",
    justifyContent: "center",
  },
  viewfinderBarcodeBox: {
    height: 165,
  },
  barcodeRedLine: {
    height: 2,
    marginHorizontal: 22,
    backgroundColor: "#fb7185",
  },
  cameraBottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cameraSideBtn: {
    width: 64,
    alignItems: "center",
    gap: 4,
  },
  cameraSideBtnText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "600",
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
  finishStitchEarlyBtn: {
    width: 68,
    alignItems: "center",
    gap: 3,
    backgroundColor: "#059669",
    paddingVertical: 8,
    borderRadius: 13,
  },
  finishStitchEarlyText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "800",
  },
  manualBarcodeFallbackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 999,
  },
  manualBarcodeFallbackText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});
