import React, { useState } from "react";
import {
  Alert,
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
import { parseImportedProfilesJson } from "../lib/storage";
import {
  ACTIVE_INGREDIENT_CHIPS,
  ALLERGY_CHIPS,
  AVATAR_OPTIONS,
  CONDITION_CHIPS,
} from "../lib/presets";
import SafetyPassportModal from "../components/SafetyPassportModal";

interface ProfilesScreenProps {
  profiles: UserProfile[];
  webBaseUrl?: string;
  onSaveProfiles: (next: UserProfile[]) => void;
  onResetDefaults: () => void;
}

interface ChipGroupEditorProps {
  title: string;
  subtitle: string;
  accentBg: string;
  accentText: string;
  suggestions: string[];
  selected: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}

function ChipGroupEditor({
  title,
  subtitle,
  accentBg,
  accentText,
  suggestions,
  selected,
  placeholder,
  onChange,
}: ChipGroupEditorProps) {
  const [inputValue, setInputValue] = useState("");

  const toggleChip = (chip: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (selected.includes(chip)) {
      onChange(selected.filter((x) => x !== chip));
    } else {
      onChange([...selected, chip]);
    }
  };

  const addCustom = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!selected.includes(trimmed)) {
      onChange([...selected, trimmed]);
    }
    setInputValue("");
  };

  return (
    <View style={styles.chipSectionCard}>
      <Text style={styles.chipSectionTitle}>{title}</Text>
      <Text style={styles.chipSectionSubtitle}>{subtitle}</Text>

      {selected.length > 0 && (
        <View style={styles.chipWrapRow}>
          {selected.map((item) => (
            <Pressable
              key={item}
              onPress={() => toggleChip(item)}
              style={[styles.selectedPill, { backgroundColor: accentBg }]}
            >
              <Text style={[styles.selectedPillText, { color: accentText }]}>
                {item}
              </Text>
              <Ionicons name="close-circle" size={15} color={accentText} />
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.customInputRow}>
        <TextInput
          value={inputValue}
          onChangeText={setInputValue}
          onSubmitEditing={addCustom}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          returnKeyType="done"
          style={styles.customTextInput}
        />
        <Pressable onPress={addCustom} style={styles.addCustomBtn}>
          <Ionicons name="add" size={16} color="#ffffff" />
          <Text style={styles.addCustomBtnText}>Thêm</Text>
        </Pressable>
      </View>

      <Text style={styles.quickPickHeading}>CHỌN NHANH:</Text>
      <View style={styles.chipWrapRow}>
        {suggestions.map((chip) => {
          const active = selected.includes(chip);
          return (
            <Pressable
              key={chip}
              onPress={() => toggleChip(chip)}
              style={[
                styles.suggestionChip,
                active && styles.suggestionChipActive,
              ]}
            >
              {active && (
                <Ionicons name="checkmark" size={13} color="#ffffff" />
              )}
              <Text
                style={[
                  styles.suggestionChipText,
                  active && styles.suggestionChipTextActive,
                ]}
              >
                {chip}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function ProfilesScreen({
  profiles,
  webBaseUrl,
  onSaveProfiles,
  onResetDefaults,
}: ProfilesScreenProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [passportProfileId, setPassportProfileId] = useState<string | null>(
    null
  );

  const activePassportProfile =
    profiles.find((p) => p.id === passportProfileId) || null;

  const handleShareBackup = async () => {
    try {
      await Share.share({
        title: "Sao lưu Hồ sơ SafeScan AI",
        message: JSON.stringify({ profiles }, null, 2),
      });
    } catch {
      // ignore
    }
  };

  const handleImportBackup = () => {
    try {
      const imported = parseImportedProfilesJson(importText);
      onSaveProfiles(imported);
      setImportText("");
      setShowJsonModal(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      Alert.alert(
        "Khôi phục thành công",
        `Đã nhập và lưu ${imported.length} hồ sơ sức khỏe vào máy.`
      );
    } catch (err) {
      Alert.alert(
        "Không thể nhập dữ liệu",
        err instanceof Error ? err.message : "Mã sao lưu không hợp lệ."
      );
    }
  };

  const [draft, setDraft] = useState<UserProfile>({
    id: "",
    name: "",
    avatar: "👩",
    conditions: [],
    active_ingredients: [],
    allergies: [],
  });

  const openCreateModal = () => {
    setEditingId(null);
    setDraft({
      id: `p_${Date.now()}`,
      name: "",
      avatar: "👩",
      conditions: [],
      active_ingredients: [],
      allergies: [],
    });
    setModalVisible(true);
  };

  const openEditModal = (profile: UserProfile) => {
    setEditingId(profile.id);
    setDraft({
      ...profile,
      avatar: profile.avatar || "🧑",
      conditions: [...profile.conditions],
      active_ingredients: [...profile.active_ingredients],
      allergies: [...profile.allergies],
    });
    setModalVisible(true);
  };

  const handleSave = () => {
    const cleanName = draft.name.trim();
    if (!cleanName) {
      Alert.alert("Thiếu tên hồ sơ", "Vui lòng nhập tên cho hồ sơ này.");
      return;
    }

    const updatedProfile: UserProfile = {
      ...draft,
      name: cleanName,
    };

    if (editingId) {
      onSaveProfiles(
        profiles.map((p) => (p.id === editingId ? updatedProfile : p))
      );
    } else {
      onSaveProfiles([...profiles, updatedProfile]);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setModalVisible(false);
  };

  const handleDelete = (profile: UserProfile) => {
    if (profiles.length <= 1) {
      Alert.alert(
        "Giữ ít nhất 1 hồ sơ",
        "Ứng dụng cần tối thiểu 1 hồ sơ sức khỏe để đối chiếu thành phần."
      );
      return;
    }
    Alert.alert(
      "Xóa hồ sơ?",
      `Bạn có chắc muốn xóa hồ sơ "${profile.name}"?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xóa",
          style: "destructive",
          onPress: () => {
            onSaveProfiles(profiles.filter((p) => p.id !== profile.id));
          },
        },
      ]
    );
  };

  const handleConfirmReset = () => {
    Alert.alert(
      "Khôi phục hồ sơ mẫu?",
      "Danh sách hồ sơ sẽ đặt lại về 3 hồ sơ mẫu mặc định của gia đình.",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Khôi phục",
          onPress: () => {
            onResetDefaults();
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Card */}
      <View style={styles.headerCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Hồ Sơ Sức Khỏe Cá Nhân & Gia Đình</Text>
          <Text style={styles.headerSubtitle}>
            Cài đặt 1 lần duy nhất — dữ liệu chỉ lưu riêng tư ngay trên bộ nhớ điện thoại của bạn.
          </Text>
        </View>

        <View style={styles.headerActionsRow}>
          <Pressable
            onPress={openCreateModal}
            style={styles.primaryAddBtn}
          >
            <Ionicons name="person-add" size={16} color="#ffffff" />
            <Text style={styles.primaryAddBtnText}>Thêm thành viên</Text>
          </Pressable>

          <Pressable
            onPress={() => setShowJsonModal(true)}
            style={styles.secondaryOutlineBtn}
          >
            <Ionicons name="cloud-upload-outline" size={15} color="#475569" />
            <Text style={styles.secondaryOutlineBtnText}>Sao lưu / Nhập</Text>
          </Pressable>

          <Pressable
            onPress={handleConfirmReset}
            style={styles.secondaryOutlineBtn}
          >
            <Ionicons name="refresh" size={15} color="#475569" />
            <Text style={styles.secondaryOutlineBtnText}>Mẫu gốc</Text>
          </Pressable>
        </View>
      </View>

      {/* Danh sách hồ sơ */}
      {profiles.map((profile) => {
        const totalTags =
          profile.conditions.length +
          profile.active_ingredients.length +
          profile.allergies.length;

        return (
          <View key={profile.id} style={styles.profileCard}>
            <View style={styles.profileTopRow}>
              <View style={styles.avatarBox}>
                <Text style={styles.avatarEmoji}>{profile.avatar || "🧑"}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName}>{profile.name}</Text>
                <Text style={styles.profileMeta}>
                  {totalTags} tiêu chí cảnh báo đang bật
                </Text>
              </View>

              <Pressable
                onPress={() => openEditModal(profile)}
                style={styles.iconActionBtn}
              >
                <Ionicons name="create-outline" size={20} color="#059669" />
              </Pressable>

              <Pressable
                onPress={() => handleDelete(profile)}
                style={styles.iconActionBtn}
              >
                <Ionicons name="trash-outline" size={19} color="#e11d48" />
              </Pressable>
            </View>

            {profile.conditions.length > 0 && (
              <View style={styles.tagGroup}>
                <Text style={styles.tagGroupLabel}>TÌNH TRẠNG CƠ ĐỊA</Text>
                <View style={styles.chipWrapRow}>
                  {profile.conditions.map((c) => (
                    <View
                      key={c}
                      style={[styles.readOnlyBadge, { backgroundColor: "#fef3c7" }]}
                    >
                      <Text style={[styles.readOnlyBadgeText, { color: "#92400e" }]}>
                        {c}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {profile.active_ingredients.length > 0 && (
              <View style={styles.tagGroup}>
                <Text style={styles.tagGroupLabel}>HOẠT CHẤT ĐANG DÙNG</Text>
                <View style={styles.chipWrapRow}>
                  {profile.active_ingredients.map((a) => (
                    <View
                      key={a}
                      style={[styles.readOnlyBadge, { backgroundColor: "#e0e7ff" }]}
                    >
                      <Text style={[styles.readOnlyBadgeText, { color: "#3730a3" }]}>
                        {a}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {profile.allergies.length > 0 && (
              <View style={styles.tagGroup}>
                <Text style={styles.tagGroupLabel}>DỊ ỨNG / TRÁNH TUYỆT ĐỐI</Text>
                <View style={styles.chipWrapRow}>
                  {profile.allergies.map((al) => (
                    <View
                      key={al}
                      style={[styles.readOnlyBadge, { backgroundColor: "#ffe4e6" }]}
                    >
                      <Text style={[styles.readOnlyBadgeText, { color: "#9f1239" }]}>
                        {al}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Nút mở Thẻ Hộ Chiếu Dị Ứng Song Ngữ Việt - Anh / Mã QR */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {}
                );
                setPassportProfileId(profile.id);
              }}
              style={styles.passportOpenBtn}
            >
              <Ionicons name="qr-code-outline" size={16} color="#be123c" />
              <Text style={styles.passportOpenBtnText}>
                Hộ Chiếu Dị Ứng (Việt – Anh / Mã QR)
              </Text>
              <Ionicons name="chevron-forward" size={15} color="#be123c" />
            </Pressable>
          </View>
        );
      })}

      {/* Modal Thêm / Sửa Hồ sơ */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: "#f8fafc" }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCancelText}>Hủy</Text>
            </Pressable>
            <Text style={styles.modalHeaderTitle}>
              {editingId ? "Chỉnh sửa hồ sơ" : "Thêm thành viên"}
            </Text>
            <Pressable onPress={handleSave} style={styles.modalSavePill}>
              <Text style={styles.modalSavePillText}>Lưu</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.chipSectionCard}>
              <Text style={styles.chipSectionTitle}>Biểu tượng & Tên hồ sơ</Text>
              <View style={styles.avatarSelectorRow}>
                {AVATAR_OPTIONS.map((emo) => {
                  const selected = draft.avatar === emo;
                  return (
                    <Pressable
                      key={emo}
                      onPress={() => setDraft({ ...draft, avatar: emo })}
                      style={[
                        styles.avatarPickBtn,
                        selected && styles.avatarPickBtnActive,
                      ]}
                    >
                      <Text style={{ fontSize: 22 }}>{emo}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={draft.name}
                onChangeText={(text) => setDraft({ ...draft, name: text })}
                placeholder="VD: Bản thân (Thai kỳ), Bé Bi, Mẹ..."
                placeholderTextColor="#94a3b8"
                style={styles.nameInput}
              />
            </View>

            <ChipGroupEditor
              title="1. Tình trạng cơ địa / Thai kỳ / Bệnh lý"
              subtitle="VD: Đang bầu, cho con bú, da nhạy cảm, bất dung nạp Lactose..."
              accentBg="#fef3c7"
              accentText="#92400e"
              suggestions={CONDITION_CHIPS}
              selected={draft.conditions}
              placeholder="Nhập thêm tình trạng riêng..."
              onChange={(conditions) => setDraft({ ...draft, conditions })}
            />

            <ChipGroupEditor
              title="2. Hoạt chất Skincare / Thuốc đang dùng"
              subtitle="Giúp AI phát hiện xung đột treatment (Retinol, Tretinoin, BHA...)"
              accentBg="#e0e7ff"
              accentText="#3730a3"
              suggestions={ACTIVE_INGREDIENT_CHIPS}
              selected={draft.active_ingredients}
              placeholder="VD: Tretinoin 0.05% buổi tối..."
              onChange={(active_ingredients) =>
                setDraft({ ...draft, active_ingredients })
              }
            />

            <ChipGroupEditor
              title="3. Dị ứng & Chất muốn tránh tuyệt đối"
              subtitle="Phát hiện trên bao bì là báo ĐỎ ngay lập tức"
              accentBg="#ffe4e6"
              accentText="#9f1239"
              suggestions={ALLERGY_CHIPS}
              selected={draft.allergies}
              placeholder="VD: Đạm sữa bò, Đậu phộng, Paraben..."
              onChange={(allergies) => setDraft({ ...draft, allergies })}
            />

            <Pressable onPress={handleSave} style={styles.bottomSaveBtn}>
              <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
              <Text style={styles.bottomSaveBtnText}>Lưu Hồ Sơ Vào Máy</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Sao Lưu / Chia Sẻ & Khôi Phục Hồ Sơ Gia Đình */}
      <Modal
        visible={showJsonModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowJsonModal(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: "#f8fafc" }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setShowJsonModal(false)}>
              <Text style={styles.modalCancelText}>Đóng</Text>
            </Pressable>
            <Text style={styles.modalHeaderTitle}>
              Sao Lưu & Chia Sẻ Hồ Sơ
            </Text>
            <View style={{ width: 42 }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.chipSectionCard}>
              <Text style={styles.chipSectionTitle}>
                📤 Xuất / Gửi hồ sơ sang điện thoại khác
              </Text>
              <Text style={styles.chipSectionSubtitle}>
                Gửi nhanh bộ hồ sơ dị ứng & thai kỳ qua Zalo, Tin nhắn hoặc Ghi chú để người nhà đi siêu thị quét hộ.
              </Text>

              <Pressable
                onPress={handleShareBackup}
                style={styles.bottomSaveBtn}
              >
                <Ionicons name="share-social-outline" size={19} color="#ffffff" />
                <Text style={styles.bottomSaveBtnText}>
                  Chia Sẻ / Sao Lưu Bộ Hồ Sơ ({profiles.length} người)
                </Text>
              </Pressable>

              <View style={styles.jsonDialog}>
                <ScrollView style={{ maxHeight: 160 }}>
                  <Text style={styles.jsonCode}>
                    {JSON.stringify({ profiles }, null, 2)}
                  </Text>
                </ScrollView>
              </View>
            </View>

            <View style={styles.chipSectionCard}>
              <Text style={styles.chipSectionTitle}>
                📥 Khôi phục / Nhập hồ sơ từ máy khác
              </Text>
              <Text style={styles.chipSectionSubtitle}>
                Dán đoạn mã JSON sao lưu mà bạn nhận được vào ô dưới đây để nạp toàn bộ hồ sơ.
              </Text>

              <TextInput
                value={importText}
                onChangeText={setImportText}
                placeholder='Dán mã JSON bắt đầu bằng {"profiles": [...]} vào đây...'
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                style={[styles.nameInput, { minHeight: 120 }]}
              />

              <Pressable
                disabled={!importText.trim()}
                onPress={handleImportBackup}
                style={[
                  styles.bottomSaveBtn,
                  { backgroundColor: "#0f172a" },
                  !importText.trim() && { opacity: 0.45 },
                ]}
              >
                <Ionicons name="download-outline" size={19} color="#ffffff" />
                <Text style={styles.bottomSaveBtnText}>
                  Nạp & Khôi Phục Hồ Sơ Ngay
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      <SafetyPassportModal
        visible={activePassportProfile !== null}
        profile={activePassportProfile}
        webBaseUrl={webBaseUrl}
        onClose={() => setPassportProfileId(null)}
        onUpdateEmergencyContact={(profileId, contact) => {
          onSaveProfiles(
            profiles.map((p) =>
              p.id === profileId ? { ...p, emergency_contact: contact } : p
            )
          );
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  headerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 14,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: "#64748b",
    marginTop: 4,
    lineHeight: 18,
  },
  headerActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  primaryAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#059669",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  primaryAddBtnText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13,
  },
  secondaryOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  secondaryOutlineBtnText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 12.5,
  },
  profileCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  profileTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatarBox: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEmoji: {
    fontSize: 24,
  },
  profileName: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  profileMeta: {
    fontSize: 12,
    color: "#94a3b8",
    marginTop: 2,
  },
  iconActionBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
  },
  tagGroup: {
    gap: 6,
  },
  tagGroupLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#94a3b8",
    letterSpacing: 0.5,
  },
  chipWrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  readOnlyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  readOnlyBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  passportOpenBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 13,
    marginTop: 2,
  },
  passportOpenBtnText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "800",
    color: "#be123c",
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
  modalCancelText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#64748b",
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  modalSavePill: {
    backgroundColor: "#059669",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  modalSavePillText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13.5,
  },
  modalScrollContent: {
    padding: 16,
    paddingBottom: 44,
    gap: 14,
  },
  chipSectionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  chipSectionTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  chipSectionSubtitle: {
    fontSize: 12,
    color: "#64748b",
    marginTop: -4,
  },
  avatarSelectorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  avatarPickBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
  },
  avatarPickBtnActive: {
    borderColor: "#059669",
    borderWidth: 2,
    backgroundColor: "#ecfdf5",
  },
  nameInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    fontWeight: "600",
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  selectedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  selectedPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  customInputRow: {
    flexDirection: "row",
    gap: 8,
  },
  customTextInput: {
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
  addCustomBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#0f172a",
    paddingHorizontal: 13,
    borderRadius: 12,
    justifyContent: "center",
  },
  addCustomBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "700",
  },
  quickPickHeading: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#94a3b8",
    letterSpacing: 0.6,
  },
  suggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
  },
  suggestionChipActive: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  suggestionChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  suggestionChipTextActive: {
    color: "#ffffff",
  },
  bottomSaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 4,
  },
  bottomSaveBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
  },
  jsonBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.7)",
    justifyContent: "center",
    padding: 18,
  },
  jsonDialog: {
    backgroundColor: "#0f172a",
    borderRadius: 22,
    padding: 18,
  },
  jsonHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  jsonTitle: {
    color: "#f8fafc",
    fontSize: 14,
    fontWeight: "700",
  },
  jsonCode: {
    color: "#6ee7b7",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 11.5,
    lineHeight: 17,
  },
});
