import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import {
  MedicationItem,
  ShelfItem,
  UserProfile,
} from "../types/safescan";
import {
  auditMedicationCabinet,
  CommonVnMedicationPreset,
  extractMedicationsFromPhotoWithGemini,
  VN_COMMON_MEDICATIONS,
} from "../lib/drugInteractionService";

interface MedicationGuardSectionProps {
  activeProfile: UserProfile;
  allMedications: MedicationItem[];
  myShelfItems: ShelfItem[];
  hasApiKey: boolean;
  apiKey: string;
  proxyUrl?: string;
  model?: string;
  onSaveMedications: (nextAll: MedicationItem[]) => void;
  onOpenApiSettings: () => void;
}

export default function MedicationGuardSection({
  activeProfile,
  allMedications,
  myShelfItems,
  hasApiKey,
  apiKey,
  proxyUrl,
  model,
  onSaveMedications,
  onOpenApiSettings,
}: MedicationGuardSectionProps) {
  const [pickerModalOpen, setPickerModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [customActives, setCustomActives] = useState("");
  const [isScanningPill, setIsScanningPill] = useState(false);

  const myMeds = useMemo(
    () => allMedications.filter((m) => m.profileId === activeProfile.id),
    [allMedications, activeProfile.id]
  );

  const auditReport = useMemo(
    () =>
      auditMedicationCabinet({
        medications: myMeds,
        shelfItems: myShelfItems,
        profile: activeProfile,
      }),
    [myMeds, myShelfItems, activeProfile]
  );

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return VN_COMMON_MEDICATIONS;
    return VN_COMMON_MEDICATIONS.filter(
      (p) =>
        p.brandName.toLowerCase().includes(q) ||
        p.activeSubstancesText.toLowerCase().includes(q) ||
        p.groupLabel.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleAddPresetMed = (preset: CommonVnMedicationPreset) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    const exists = myMeds.some(
      (m) => m.brandName.toLowerCase() === preset.brandName.toLowerCase()
    );
    if (exists) {
      setPickerModalOpen(false);
      return;
    }
    const created: MedicationItem = {
      id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      profileId: activeProfile.id,
      brandName: preset.brandName,
      activeSubstancesText: preset.activeSubstancesText,
      addedAt: new Date().toISOString(),
    };
    onSaveMedications([created, ...allMedications]);
    setPickerModalOpen(false);
  };

  const handleAddCustomMed = () => {
    if (!customBrand.trim()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    const created: MedicationItem = {
      id: `med_${Date.now()}`,
      profileId: activeProfile.id,
      brandName: customBrand.trim(),
      activeSubstancesText:
        customActives.trim() || customBrand.trim(),
      addedAt: new Date().toISOString(),
    };
    onSaveMedications([created, ...allMedications]);
    setCustomBrand("");
    setCustomActives("");
    setPickerModalOpen(false);
  };

  const handleLoadSamplePrescriptionConflict = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const samplePresets = [
      VN_COMMON_MEDICATIONS[0], // Panadol Extra (Paracetamol 500mg)
      VN_COMMON_MEDICATIONS[1], // Tiffy Dey (Paracetamol 500mg + Chlorpheniramine)
      VN_COMMON_MEDICATIONS[6], // Ciprofloxacin 500mg (Kỵ Sữa / Canxi / Sắt)
    ];
    const existingLower = new Set(myMeds.map((m) => m.brandName.toLowerCase()));
    const added: MedicationItem[] = samplePresets
      .filter((p) => !existingLower.has(p.brandName.toLowerCase()))
      .map((p, idx) => ({
        id: `med_sample_${Date.now()}_${idx}`,
        profileId: activeProfile.id,
        brandName: p.brandName,
        activeSubstancesText: p.activeSubstancesText,
        addedAt: new Date().toISOString(),
      }));
    onSaveMedications([...added, ...allMedications]);
  };

  const handleScanBlisterOrPrescription = async (useCamera: boolean) => {
    if (!hasApiKey) {
      Alert.alert(
        "Cần Gemini API Key để đọc ảnh vỉ thuốc",
        "Để AI đọc chữ trên vỉ thuốc / đơn thuốc, bạn hãy nhập khóa Gemini miễn phí (hoặc chọn trực tiếp trong Danh mục 16 thuốc phổ biến Offline ngay bên dưới!).",
        [
          { text: "Chọn thuốc Offline", onPress: () => setPickerModalOpen(true) },
          { text: "Nhập API Key", onPress: onOpenApiSettings },
          { text: "Đóng", style: "cancel" },
        ]
      );
      return;
    }

    try {
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            "Chưa cấp quyền Camera",
            "Vui lòng cấp quyền Camera để chụp vỉ thuốc hoặc đơn thuốc."
          );
          return;
        }
      }

      const picked = useCamera
        ? await ImagePicker.launchCameraAsync({
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          });

      if (picked.canceled || !picked.assets?.[0]?.uri) return;

      setIsScanningPill(true);
      const asset = picked.assets[0];
      const resizeOps =
        asset.width && asset.width > 1280 ? [{ resize: { width: 1280 } }] : [];
      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        resizeOps,
        {
          compress: 0.8,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );

      if (!manipulated.base64) {
        throw new Error("Không thể xử lý ảnh vỉ thuốc.");
      }

      const extracted = await extractMedicationsFromPhotoWithGemini({
        apiKey,
        proxyUrl,
        model,
        base64Data: manipulated.base64,
      });

      if (extracted.length === 0) {
        Alert.alert(
          "Chưa đọc rõ tên thuốc",
          "Ảnh vỉ thuốc hoặc đơn thuốc hơi mờ/lóa mặt nhôm. Bạn hãy chụp gần mặt in chữ tên hoạt chất hoặc chọn nhanh trong danh mục thuốc nhé!"
        );
        return;
      }

      const newItems: MedicationItem[] = extracted.map((e, idx) => ({
        id: `med_ai_${Date.now()}_${idx}`,
        profileId: activeProfile.id,
        brandName: e.brandName,
        activeSubstancesText: e.activeSubstancesText || e.brandName,
        dosageNote: e.dosageNote || undefined,
        addedAt: new Date().toISOString(),
      }));

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      onSaveMedications([...newItems, ...allMedications]);
    } catch (err) {
      Alert.alert(
        "Lỗi đọc ảnh thuốc",
        err instanceof Error ? err.message : "Không thể phân tích ảnh vỉ thuốc."
      );
    } finally {
      setIsScanningPill(false);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      {/* HEADER TỦ THUỐC & CHỤP VỈ THUỐC / ĐƠN THUỐC */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.tagRed}>PILL & FOOD-DRUG GUARD</Text>
            <Text style={styles.cardTitle}>
              Cảnh Báo Trùng Thuốc & Tương Kỵ Ăn Uống
            </Text>
          </View>
          <Pressable
            onPress={() => setPickerModalOpen(true)}
            style={styles.addMedBtn}
          >
            <Ionicons name="add" size={16} color="#ffffff" />
            <Text style={styles.addMedBtnText}>Thêm thuốc</Text>
          </Pressable>
        </View>

        <Text style={styles.subHint}>
          Phát hiện uống trùng hoạt chất gốc (như Paracetamol ẩn trong nhiều thuốc cảm), đối chiếu chéo với Tủ Vitamin/Sữa ở nhà và tự cảnh báo khi bạn ra siêu thị quét đồ ăn kỵ thuốc!
        </Text>

        {/* Nút Chụp Vỉ Thuốc / Chọn Ảnh Toa Thuốc AI */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            disabled={isScanningPill}
            onPress={() => handleScanBlisterOrPrescription(true)}
            style={styles.cameraPillBtn}
          >
            {isScanningPill ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons name="camera" size={17} color="#ffffff" />
            )}
            <Text style={styles.cameraPillBtnText}>
              {isScanningPill ? "AI đang đọc vỉ thuốc..." : "Chụp Vỉ / Đơn Thuốc"}
            </Text>
          </Pressable>

          <Pressable
            disabled={isScanningPill}
            onPress={() => handleScanBlisterOrPrescription(false)}
            style={styles.galleryPillBtn}
          >
            <Ionicons name="images-outline" size={17} color="#0f172a" />
            <Text style={styles.galleryPillBtnText}>Ảnh có sẵn</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={handleLoadSamplePrescriptionConflict}
          style={styles.sampleConflictBtn}
        >
          <Ionicons name="flask-outline" size={15} color="#9f1239" />
          <Text style={styles.sampleConflictText}>
            + Thử ca mẫu: Uống Panadol + Tiffy (trùng Paracetamol) & Kháng sinh kỵ Sữa/Canxi
          </Text>
        </Pressable>
      </View>

      {myMeds.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="medkit-outline" size={34} color="#94a3b8" />
          <Text style={styles.emptyTitle}>
            Tủ thuốc đang uống của {activeProfile.name} đang trống
          </Text>
          <Text style={styles.emptyDesc}>
            Bấm &ldquo;+ Thêm thuốc&rdquo; để chọn từ 16 loại thuốc phổ biến tại nhà thuốc VN, chụp vỉ thuốc, hoặc bấm nút &ldquo;Thử ca mẫu&rdquo; phía trên để xem hệ thống bắt trùng Paracetamol & tương kỵ Sữa/Canxi!
          </Text>
        </View>
      ) : (
        <>
          {/* 1. CẢNH BÁO ĐỎ: TRÙNG LẶP HOẠT CHẤT GỐC GÂY QUÁ LIỀU */}
          {auditReport.duplicateAlerts.map((dup, idx) => (
            <View key={`dup_${idx}`} style={styles.dangerDuplicateCard}>
              <View style={styles.dangerHeaderRow}>
                <Ionicons name="warning" size={22} color="#ffffff" />
                <Text style={styles.dangerHeaderTitle}>
                  CẢNH BÁO TRÙNG HOẠT CHẤT GỐC!
                </Text>
              </View>

              <Text style={styles.dupGroupLabel}>
                Hoạt chất bị lặp: {dup.canonicalGroup}
              </Text>
              <Text style={styles.dupMedsInvolved}>
                Có cùng lúc trong: {dup.involvedMedications.join("  +  ")}
              </Text>
              <Text style={styles.dupDangerText}>{dup.overdoseDanger}</Text>

              <View style={styles.dupActionBox}>
                <Text style={styles.dupActionText}>
                  ✅ Xử trí an toàn: {dup.safeAction}
                </Text>
              </View>
            </View>
          ))}

          {/* 2. CẢNH BÁO ĐỎ: THUỐC CHỐNG CHỈ ĐỊNH VỚI HỒ SƠ CƠ ĐỊA (THAI KỲ / HEN / G6PD / TRẺ NHỎ) */}
          {auditReport.profileContraindications.map((ci, idx) => (
            <View key={`ci_${idx}`} style={styles.contraCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.contraTitle}>
                  ⛔ Chống chỉ định với hồ sơ {activeProfile.name}:{" "}
                  {ci.medicationName}
                </Text>
              </View>
              <Text style={styles.contraReason}>{ci.reason}</Text>
            </View>
          ))}

          {/* 3. BẢNG TƯƠNG KỴ THUỐC – THỰC PHẨM & ĐỐI CHIẾU CHÉO TỦ ĐỒ Ở NHÀ */}
          {auditReport.foodDrugAlerts.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionHeaderTitle}>
                🍽️ Tương Kỵ Thực Phẩm – Thuốc & Giờ Uống Cách Ly
              </Text>

              {auditReport.foodDrugAlerts.map((fd) => {
                const isRed = fd.severity === "RED";
                return (
                  <View
                    key={fd.id}
                    style={[
                      styles.fdAlertBox,
                      isRed ? styles.fdAlertRed : styles.fdAlertYellow,
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text
                        style={[
                          styles.fdMedTitle,
                          { color: isRed ? "#881337" : "#78350f" },
                        ]}
                      >
                        💊 {fd.medicationName}
                      </Text>
                      <View
                        style={[
                          styles.sevPill,
                          {
                            backgroundColor: isRed ? "#e11d48" : "#d97706",
                          },
                        ]}
                      >
                        <Text style={styles.sevPillText}>
                          {isRed ? "KỴ MẠNH" : "LƯU Ý"}
                        </Text>
                      </View>
                    </View>

                    {fd.matchedInMyShelf.length > 0 && (
                      <View style={styles.shelfCrossHitBanner}>
                        <Ionicons
                          name="alert-circle"
                          size={15}
                          color="#be123c"
                        />
                        <Text style={styles.shelfCrossHitText}>
                          Phát hiện đụng trực tiếp với món trong Tủ Đồ của bạn:{" "}
                          <Text style={{ fontWeight: "900" }}>
                            {fd.matchedInMyShelf.join(", ")}
                          </Text>
                          !
                        </Text>
                      </View>
                    )}

                    <Text style={styles.fdAvoidLine}>
                      🚫 Tránh dùng cùng:{" "}
                      <Text style={{ fontWeight: "800" }}>
                        {fd.conflictingFoodsSummary}
                      </Text>
                    </Text>

                    <Text style={styles.fdMealLine}>
                      ⏰ Thời điểm uống: {fd.mealTimingRule}
                    </Text>

                    <Text style={styles.fdSpacingLine}>
                      → {fd.spacingInstruction}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* 4. DANH SÁCH CÁC THUỐC ĐANG LƯU TRONG TỦ */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionHeaderTitle}>
                📋 Thuốc đang theo dõi ({myMeds.length} loại)
              </Text>
              <Pressable
                onPress={() =>
                  onSaveMedications(
                    allMedications.filter(
                      (m) => m.profileId !== activeProfile.id
                    )
                  )
                }
              >
                <Text
                  style={{ fontSize: 12, color: "#e11d48", fontWeight: "700" }}
                >
                  Xóa hết đơn
                </Text>
              </Pressable>
            </View>

            <Text style={styles.subHint}>
              Khi bạn giữ thuốc ở đây và chuyển sang tab Quét Nhãn chụp sữa, nước ép hay bia rượu, ứng dụng sẽ tự động cảnh báo nếu món đó kỵ thuốc đang uống!
            </Text>

            {myMeds.map((med) => (
              <View key={med.id} style={styles.medRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.medBrand}>{med.brandName}</Text>
                  <Text style={styles.medActives}>
                    Hoạt chất gốc: {med.activeSubstancesText}
                  </Text>
                  {med.dosageNote ? (
                    <Text style={styles.medDosage}>📌 {med.dosageNote}</Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() =>
                    onSaveMedications(
                      allMedications.filter((x) => x.id !== med.id)
                    )
                  }
                  style={{ padding: 6 }}
                >
                  <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                </Pressable>
              </View>
            ))}
          </View>
        </>
      )}

      {/* MODAL THÊM THUỐC TỪ DANH MỤC NHÀ THUỐC VN HOẶC TỰ NHẬP */}
      <Modal
        visible={pickerModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: "#f8fafc" }}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setPickerModalOpen(false)}>
              <Text style={{ color: "#64748b", fontWeight: "700" }}>Đóng</Text>
            </Pressable>
            <Text style={{ fontSize: 15.5, fontWeight: "800" }}>
              Thêm Thuốc Đang Uống ({activeProfile.name})
            </Text>
            <View style={{ width: 36 }} />
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 16, gap: 14 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Tự nhập nhanh tên thuốc riêng */}
            <View style={styles.card}>
              <Text style={styles.sectionHeaderTitle}>
                ✍️ Tự nhập tên thuốc / hoạt chất trên vỉ
              </Text>
              <TextInput
                value={customBrand}
                onChangeText={setCustomBrand}
                placeholder="Tên thuốc (VD: Hapacol 650, Zinnat, Medrol...)"
                placeholderTextColor="#94a3b8"
                style={styles.input}
              />
              <TextInput
                value={customActives}
                onChangeText={setCustomActives}
                placeholder="Hoạt chất gốc nếu biết (VD: Paracetamol 650mg...)"
                placeholderTextColor="#94a3b8"
                style={styles.input}
              />
              <Pressable
                onPress={handleAddCustomMed}
                style={styles.saveCustomBtn}
              >
                <Text style={styles.saveCustomBtnText}>
                  + Lưu thuốc này vào Tủ Thuốc
                </Text>
              </Pressable>
            </View>

            {/* Chọn 1 chạm từ 16 loại thuốc phổ biến tại Nhà thuốc Việt Nam */}
            <View style={styles.card}>
              <Text style={styles.sectionHeaderTitle}>
                🇻🇳 Chọn nhanh Thuốc phổ biến tại Việt Nam
              </Text>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Tìm Panadol, Tiffy, Kháng sinh, Huyết áp, Mỡ máu..."
                placeholderTextColor="#94a3b8"
                style={styles.input}
              />

              <View style={{ gap: 8 }}>
                {filteredPresets.map((preset) => (
                  <Pressable
                    key={preset.id}
                    onPress={() => handleAddPresetMed(preset)}
                    style={styles.presetRow}
                  >
                    <Text style={{ fontSize: 21 }}>{preset.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.presetGroup}>{preset.groupLabel}</Text>
                      <Text style={styles.presetBrand}>{preset.brandName}</Text>
                      <Text style={styles.presetActives}>
                        {preset.activeSubstancesText}
                      </Text>
                    </View>
                    <Ionicons name="add-circle" size={22} color="#059669" />
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 11,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tagRed: {
    fontSize: 10,
    fontWeight: "900",
    color: "#be123c",
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#0f172a",
    marginTop: 2,
  },
  subHint: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 17,
  },
  addMedBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#be123c",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addMedBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "800",
  },
  cameraPillBtn: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0f172a",
    paddingVertical: 11,
    borderRadius: 13,
  },
  cameraPillBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "800",
  },
  galleryPillBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingVertical: 11,
    borderRadius: 13,
  },
  galleryPillBtnText: {
    color: "#0f172a",
    fontSize: 12.5,
    fontWeight: "700",
  },
  sampleConflictBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  sampleConflictText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "800",
    color: "#9f1239",
    lineHeight: 16,
  },
  emptyBox: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  emptyDesc: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  dangerDuplicateCard: {
    backgroundColor: "#dc2626",
    borderRadius: 22,
    padding: 16,
    gap: 8,
  },
  dangerHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dangerHeaderTitle: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  dupGroupLabel: {
    color: "#fef2f2",
    fontSize: 14.5,
    fontWeight: "900",
  },
  dupMedsInvolved: {
    color: "#fde68a",
    fontSize: 13,
    fontWeight: "800",
  },
  dupDangerText: {
    color: "#ffffff",
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "600",
  },
  dupActionBox: {
    backgroundColor: "rgba(0,0,0,0.22)",
    padding: 10,
    borderRadius: 12,
  },
  dupActionText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
  },
  contraCard: {
    backgroundColor: "#fff1f2",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#f43f5e",
    gap: 6,
  },
  contraTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "900",
    color: "#881337",
  },
  contraReason: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#9f1239",
    lineHeight: 18,
  },
  sectionHeaderTitle: {
    fontSize: 14.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  fdAlertBox: {
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    gap: 6,
  },
  fdAlertRed: {
    backgroundColor: "#fff1f2",
    borderColor: "#fecdd3",
  },
  fdAlertYellow: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  fdMedTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "900",
  },
  sevPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sevPillText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "900",
  },
  shelfCrossHitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffe4e6",
    borderWidth: 1,
    borderColor: "#fda4af",
    padding: 9,
    borderRadius: 11,
  },
  shelfCrossHitText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "700",
    color: "#9f1239",
    lineHeight: 16,
  },
  fdAvoidLine: {
    fontSize: 12,
    color: "#1e293b",
    lineHeight: 17,
  },
  fdMealLine: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f766e",
    lineHeight: 17,
  },
  fdSpacingLine: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 17,
  },
  medRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 10,
  },
  medBrand: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  medActives: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  medDosage: {
    fontSize: 11.5,
    color: "#059669",
    fontWeight: "700",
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
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  saveCustomBtn: {
    backgroundColor: "#059669",
    paddingVertical: 12,
    borderRadius: 13,
    alignItems: "center",
  },
  saveCustomBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  presetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: 14,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  presetGroup: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#be123c",
  },
  presetBrand: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  presetActives: {
    fontSize: 11.5,
    color: "#64748b",
  },
});
