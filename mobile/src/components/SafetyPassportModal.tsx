import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { UserProfile } from "../types/safescan";
import {
  buildSafetyPassport,
  generateQrMatrix,
} from "../lib/passportService";

interface SafetyPassportModalProps {
  visible: boolean;
  profile: UserProfile | null;
  webBaseUrl?: string;
  onClose: () => void;
  onUpdateEmergencyContact: (profileId: string, contact: string) => void;
}

export default function SafetyPassportModal({
  visible,
  profile,
  webBaseUrl,
  onClose,
  onUpdateEmergencyContact,
}: SafetyPassportModalProps) {
  const [contactDraft, setContactDraft] = useState("");
  const [qrMode, setQrMode] = useState<"offline_text" | "web_link">(
    "offline_text"
  );

  useEffect(() => {
    if (profile) {
      setContactDraft(profile.emergency_contact || "");
    }
  }, [profile]);

  const passport = useMemo(() => {
    if (!profile) return null;
    return buildSafetyPassport(
      {
        ...profile,
        emergency_contact: contactDraft,
      },
      webBaseUrl || "https://safescan-ai.vercel.app"
    );
  }, [profile, contactDraft, webBaseUrl]);

  const qrMatrix = useMemo(() => {
    if (!passport) return [];
    const payload =
      qrMode === "offline_text"
        ? passport.qrOfflineText
        : passport.shareableLink;
    try {
      return generateQrMatrix(payload);
    } catch {
      return [];
    }
  }, [passport, qrMode]);

  if (!visible || !profile || !passport) return null;

  const cellSize =
    qrMatrix.length > 0 ? Math.max(3, Math.floor(196 / qrMatrix.length)) : 4;

  const handleSaveContact = () => {
    onUpdateEmergencyContact(profile.id, contactDraft.trim());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const handleSharePassport = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onUpdateEmergencyContact(profile.id, contactDraft.trim());
    try {
      await Share.share({
        title: `Hộ Chiếu Dị Ứng — ${profile.name}`,
        message: passport.shareableMessage,
      });
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="id-card" size={21} color="#dc2626" />
            <Text style={styles.headerTitle}>
              Hộ Chiếu Dị Ứng (Việt – Anh / QR)
            </Text>
          </View>
          <Pressable onPress={onClose}>
            <Ionicons name="close-circle" size={26} color="#64748b" />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
        >
          {/* Tấm thẻ Hộ Chiếu Y Tế Song Ngữ Việt - Anh */}
          <View style={styles.passportCard}>
            <View style={styles.passportTopBanner}>
              <View>
                <Text style={styles.passportBannerEn}>
                  ALLERGY & MEDICAL SAFETY PASSPORT
                </Text>
                <Text style={styles.passportBannerVi}>
                  THẺ CẢNH BÁO DỊ ỨNG DÀNH CHO TRƯỜNG HỌC, GIA ĐÌNH & NHÀ HÀNG
                </Text>
              </View>
              <Ionicons name="medical" size={24} color="#ffffff" />
            </View>

            <View style={styles.personRow}>
              <View style={styles.avatarCircle}>
                <Text style={{ fontSize: 28 }}>{passport.avatar}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.personLabel}>HỌ TÊN / FULL NAME</Text>
                <Text style={styles.personName}>{passport.profileName}</Text>
                {Boolean(contactDraft.trim()) && (
                  <Text style={styles.sosBadgeText}>
                    📞 SOS / Khẩn cấp: {contactDraft.trim()}
                  </Text>
                )}
              </View>
            </View>

            {/* Khối Dị ứng Nghiêm trọng */}
            <View style={styles.redAlertSection}>
              <Text style={styles.redAlertHeading}>
                ⛔ TRÁNH TUYỆT ĐỐI / STRICTLY AVOID:
              </Text>
              {passport.allergiesBilingual.length === 0 ? (
                <Text style={styles.emptyText}>
                  Chưa ghi nhận dị ứng đặc hiệu / No specific allergies listed
                </Text>
              ) : (
                passport.allergiesBilingual.map((item, idx) => (
                  <View key={`${idx}-${item.vi}`} style={styles.bilingualItem}>
                    <Text style={styles.viBoldText}>🇻🇳 {item.vi}</Text>
                    <Text style={styles.enSubText}>🇬🇧 {item.en}</Text>
                  </View>
                ))
              )}
            </View>

            {/* Khối Lưu ý Y tế & Cơ địa */}
            {passport.conditionsBilingual.length > 0 && (
              <View style={styles.amberNoteSection}>
                <Text style={styles.amberNoteHeading}>
                  ⚕️ TÌNH TRẠNG CƠ ĐỊA / MEDICAL CONDITIONS:
                </Text>
                {passport.conditionsBilingual.map((item, idx) => (
                  <View key={`${idx}-${item.vi}`} style={styles.bilingualItem}>
                    <Text style={styles.viConditionText}>• {item.vi}</Text>
                    <Text style={styles.enConditionText}>  {item.en}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Mã QR Code tạo trực tiếp trên máy (Offline 100%) */}
            <View style={styles.qrBlock}>
              <View style={styles.qrModeSwitch}>
                <Pressable
                  onPress={() => setQrMode("offline_text")}
                  style={[
                    styles.qrModeBtn,
                    qrMode === "offline_text" && styles.qrModeBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.qrModeText,
                      qrMode === "offline_text" && styles.qrModeTextOn,
                    ]}
                  >
                    QR Đọc Ngay (Không cần mạng)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setQrMode("web_link")}
                  style={[
                    styles.qrModeBtn,
                    qrMode === "web_link" && styles.qrModeBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.qrModeText,
                      qrMode === "web_link" && styles.qrModeTextOn,
                    ]}
                  >
                    QR Mở Trang Web
                  </Text>
                </Pressable>
              </View>

              {qrMatrix.length > 0 && (
                <View style={styles.qrFrame}>
                  {qrMatrix.map((row, rIdx) => (
                    <View key={`r-${rIdx}`} style={{ flexDirection: "row" }}>
                      {row.map((dark, cIdx) => (
                        <View
                          key={`c-${cIdx}`}
                          style={{
                            width: cellSize,
                            height: cellSize,
                            backgroundColor: dark ? "#0f172a" : "#ffffff",
                          }}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              )}

              <Text style={styles.qrCaption}>
                {qrMode === "offline_text"
                  ? "Đưa Camera điện thoại của Cô giáo / Người giúp việc / Đầu bếp quét mã này để hiện ngay cảnh báo Việt–Anh!"
                  : "Quét mã này để mở thẻ Hộ Chiếu Dị Ứng trên trình duyệt Web."}
              </Text>
            </View>
          </View>

          {/* Gắn số điện thoại khẩn cấp của Bố/Mẹ/Người thân */}
          <View style={styles.contactCard}>
            <Text style={styles.contactTitle}>
              📞 Số điện thoại liên hệ khẩn cấp (Bố/Mẹ/Người thân)
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={contactDraft}
                onChangeText={setContactDraft}
                placeholder="VD: Mẹ Lan - 0909 123 456"
                placeholderTextColor="#94a3b8"
                style={styles.contactInput}
              />
              <Pressable onPress={handleSaveContact} style={styles.savePhoneBtn}>
                <Text style={styles.savePhoneText}>Lưu SĐT</Text>
              </Pressable>
            </View>
          </View>

          <Pressable onPress={handleSharePassport} style={styles.shareBigBtn}>
            <Ionicons name="share-social" size={19} color="#ffffff" />
            <Text style={styles.shareBigBtnText}>
              Gửi Thẻ & Link Cho Cô Giáo / Người Giúp Việc
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: "900",
    color: "#0f172a",
  },
  scrollBody: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  passportCard: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#dc2626",
  },
  passportTopBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#dc2626",
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 8,
  },
  passportBannerEn: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  passportBannerVi: {
    color: "#ffe4e6",
    fontSize: 9.5,
    fontWeight: "700",
    marginTop: 2,
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    alignItems: "center",
    justifyContent: "center",
  },
  personLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#94a3b8",
  },
  personName: {
    fontSize: 18,
    fontWeight: "900",
    color: "#0f172a",
    marginTop: 1,
  },
  sosBadgeText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#be123c",
    marginTop: 3,
  },
  redAlertSection: {
    margin: 14,
    marginBottom: 8,
    backgroundColor: "#fff1f2",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "#fecdd3",
    gap: 9,
  },
  redAlertHeading: {
    fontSize: 11.5,
    fontWeight: "900",
    color: "#9f1239",
  },
  emptyText: {
    fontSize: 12.5,
    color: "#64748b",
  },
  bilingualItem: {
    gap: 2,
  },
  viBoldText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#881337",
    lineHeight: 19,
  },
  enSubText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#be123c",
    lineHeight: 17,
  },
  amberNoteSection: {
    marginHorizontal: 14,
    marginBottom: 8,
    backgroundColor: "#fffbeb",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "#fde68a",
    gap: 7,
  },
  amberNoteHeading: {
    fontSize: 11,
    fontWeight: "900",
    color: "#92400e",
  },
  viConditionText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#78350f",
  },
  enConditionText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#92400e",
  },
  qrBlock: {
    alignItems: "center",
    padding: 16,
    gap: 11,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  qrModeSwitch: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderRadius: 11,
    padding: 3,
    width: "100%",
  },
  qrModeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: "center",
  },
  qrModeBtnOn: {
    backgroundColor: "#0f172a",
  },
  qrModeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  qrModeTextOn: {
    color: "#ffffff",
  },
  qrFrame: {
    padding: 12,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
  },
  qrCaption: {
    fontSize: 11.5,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 16,
  },
  contactCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  contactTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  contactInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  savePhoneBtn: {
    backgroundColor: "#0f172a",
    paddingHorizontal: 14,
    borderRadius: 12,
    justifyContent: "center",
  },
  savePhoneText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "800",
  },
  shareBigBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 15,
    borderRadius: 16,
  },
  shareBigBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
});
