import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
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
import { AppSettings } from "../types/safescan";
import { AffiliateClickStats, loadAffiliateStats } from "../lib/storage";

interface SettingsModalProps {
  visible: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

const MODEL_OPTIONS = [
  {
    id: "gemini-flash-latest",
    label: "gemini-flash-latest (Khuyên dùng • Siêu nhanh)",
  },
  { id: "gemini-3-flash-preview", label: "gemini-3-flash-preview" },
  { id: "gemini-2.5-flash", label: "gemini-2.5-flash" },
];

export default function SettingsModal({
  visible,
  settings,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [proxyUrl, setProxyUrl] = useState(settings.proxyUrl || "");
  const [model, setModel] = useState(settings.model || "gemini-flash-latest");
  const [shopeeAffiliateId, setShopeeAffiliateId] = useState(
    settings.shopeeAffiliateId || "safescan_vn"
  );
  const [lazadaAffiliateId, setLazadaAffiliateId] = useState(
    settings.lazadaAffiliateId || "safescan_vn"
  );
  const [autoSpeakResult, setAutoSpeakResult] = useState(
    Boolean(settings.autoSpeakResult)
  );
  const [seniorLargeText, setSeniorLargeText] = useState(
    Boolean(settings.seniorLargeText)
  );
  const [affStats, setAffStats] = useState<AffiliateClickStats>({
    totalClicks: 0,
    shopeeClicks: 0,
    lazadaClicks: 0,
    byProduct: {},
  });

  useEffect(() => {
    if (visible) {
      setApiKey(settings.apiKey);
      setProxyUrl(settings.proxyUrl || "");
      setModel(settings.model || "gemini-flash-latest");
      setShopeeAffiliateId(settings.shopeeAffiliateId || "safescan_vn");
      setLazadaAffiliateId(settings.lazadaAffiliateId || "safescan_vn");
      setAutoSpeakResult(Boolean(settings.autoSpeakResult));
      setSeniorLargeText(Boolean(settings.seniorLargeText));
      loadAffiliateStats().then(setAffStats).catch(() => {});
    }
  }, [visible, settings]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <View style={styles.keyIconBox}>
                <Ionicons name="key" size={18} color="#059669" />
              </View>
              <View>
                <Text style={styles.title}>Cài Đặt Kết Nối AI & Proxy</Text>
                <Text style={styles.subtitle}>
                  Dùng khóa cá nhân hoặc máy chủ Proxy bảo mật
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#64748b" />
            </Pressable>
          </View>

          <ScrollView
            style={{ maxHeight: 420 }}
            contentContainerStyle={{ gap: 15 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ gap: 7 }}>
              <Text style={styles.label}>
                Cách 1: Google AI Studio API Key (Cá nhân)
              </Text>
              <TextInput
                value={apiKey}
                onChangeText={setApiKey}
                placeholder="AIzaSy..."
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                style={styles.input}
              />
              <Pressable
                onPress={() =>
                  Linking.openURL("https://aistudio.google.com/apikey")
                }
                style={styles.linkRow}
              >
                <Text style={styles.linkText}>
                  Lấy khóa API miễn phí tại Google AI Studio
                </Text>
                <Ionicons name="open-outline" size={14} color="#059669" />
              </Pressable>
            </View>

            <View style={{ gap: 7 }}>
              <Text style={styles.label}>
                Cách 2: Backend Proxy URL (Bảo mật khóa khi phát hành .apk)
              </Text>
              <TextInput
                value={proxyUrl}
                onChangeText={setProxyUrl}
                placeholder="VD: https://safescan-ai.vercel.app"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={styles.input}
              />
              <Text style={styles.hintText}>
                Nếu cấu hình Backend Proxy (đã đặt GEMINI_API_KEY trên Vercel), người thân cài app không cần nhập API Key cá nhân.
              </Text>
            </View>

            <View style={{ gap: 7 }}>
              <Text style={styles.label}>Chọn mô hình AI (Model)</Text>
              {MODEL_OPTIONS.map((opt) => {
                const selected = model === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setModel(opt.id)}
                    style={[
                      styles.modelOption,
                      selected && styles.modelOptionSelected,
                    ]}
                  >
                    <Ionicons
                      name={selected ? "radio-button-on" : "radio-button-off"}
                      size={18}
                      color={selected ? "#059669" : "#94a3b8"}
                    />
                    <Text
                      style={[
                        styles.modelOptionText,
                        selected && { color: "#065f46", fontWeight: "700" },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ gap: 9 }}>
              <Text style={styles.label}>
                👵 Trợ Năng Cho Ông Bà & Mẹ Bỉm Rảnh Tay
              </Text>
              <View style={styles.modelOption}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#0f172a" }}>
                    🔊 Tự động đọc kết quả Tiếng Việt
                  </Text>
                  <Text style={styles.hintText}>
                    Phát giọng nói tóm tắt Đỏ/Vàng/Xanh & lượng Đường/Muối ngay khi quét xong
                  </Text>
                </View>
                <Switch
                  value={autoSpeakResult}
                  onValueChange={setAutoSpeakResult}
                  trackColor={{ false: "#cbd5e1", true: "#10b981" }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.modelOption}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#0f172a" }}>
                    👓 Chế độ Chữ Lớn rõ nét
                  </Text>
                  <Text style={styles.hintText}>
                    Phóng to cỡ chữ màn hình Kết quả giúp người lớn tuổi đọc dễ dàng ở siêu thị
                  </Text>
                </View>
                <Switch
                  value={seniorLargeText}
                  onValueChange={setSeniorLargeText}
                  trackColor={{ false: "#cbd5e1", true: "#10b981" }}
                  thumbColor="#ffffff"
                />
              </View>
            </View>

            <View style={{ gap: 7 }}>
              <Text style={styles.label}>
                💰 Cấu hình Tiếp Thị Liên Kết (Affiliate Smart Swap)
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.hintText}>Shopee Affiliate ID</Text>
                  <TextInput
                    value={shopeeAffiliateId}
                    onChangeText={setShopeeAffiliateId}
                    placeholder="VD: 17309980123"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.hintText}>Lazada PID / Track ID</Text>
                  <TextInput
                    value={lazadaAffiliateId}
                    onChangeText={setLazadaAffiliateId}
                    placeholder="VD: mm_123456"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
              </View>
              <Text style={styles.hintText}>
                📊 Thống kê chuyển đổi Smart Swap trên máy: {affStats.totalClicks} lượt bấm mua (Shopee Mall: {affStats.shopeeClicks} • Lazada Mall: {affStats.lazadaClicks}).
              </Text>
            </View>
          </ScrollView>

          <View style={styles.footerBtns}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>Đóng</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onSave({
                  apiKey: apiKey.trim(),
                  proxyUrl: proxyUrl.trim(),
                  model: model.trim() || "gemini-flash-latest",
                  shopeeAffiliateId:
                    shopeeAffiliateId.trim() || "safescan_vn",
                  lazadaAffiliateId:
                    lazadaAffiliateId.trim() || "safescan_vn",
                  autoSpeakResult,
                  seniorLargeText,
                });
                onClose();
              }}
              style={styles.saveBtn}
            >
              <Ionicons name="checkmark" size={18} color="#ffffff" />
              <Text style={styles.saveBtnText}>Lưu Cài Đặt</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 34,
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  keyIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#ecfdf5",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 12,
    color: "#64748b",
  },
  closeBtn: {
    padding: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  hintText: {
    fontSize: 11.5,
    color: "#64748b",
    lineHeight: 16,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#059669",
  },
  modelOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  modelOptionSelected: {
    borderColor: "#059669",
    backgroundColor: "#ecfdf5",
  },
  modelOptionText: {
    fontSize: 12.5,
    color: "#475569",
    flex: 1,
  },
  footerBtns: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#475569",
  },
  saveBtn: {
    flex: 1.6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#059669",
    paddingVertical: 13,
    borderRadius: 14,
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#ffffff",
  },
});
