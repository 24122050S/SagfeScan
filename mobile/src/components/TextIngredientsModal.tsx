import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  searchCatalogByKeyword,
  VnCatalogProduct,
} from "../lib/vnProductCatalog";
import { NutritionFactsData } from "../types/safescan";

interface TextIngredientsModalProps {
  visible: boolean;
  hasApiKey: boolean;
  onClose: () => void;
  onSubmitText: (payload: {
    productName: string;
    productCategory?: string;
    ingredientsText: string;
    nutritionFacts?: NutritionFactsData;
    preferOffline: boolean;
    isCatalogItem?: boolean;
  }) => void;
  onSubmitBarcodeManual: (barcode: string) => void;
}

const ONLINE_SHOP_PRESETS = [
  {
    label: "Mẫu Shopee 1: Kem chống nắng vật lý thuần chay",
    productName: "Kem Chống Nắng Vật Lý Zinc Oxide B5",
    ingredients:
      "Water, Zinc Oxide, Titanium Dioxide, Caprylic/Capric Triglyceride, Glycerin, Panthenol, Cetearyl Alcohol, Butyrospermum Parkii (Shea Butter), Centella Asiatica Extract, Ceramide NP.",
  },
  {
    label: "Mẫu Shopee 2: Kem dưỡng trắng đêm đặc trị",
    productName: "Kem Đêm Trắng Da Mờ Thâm Retinol + Arbutin",
    ingredients:
      "Aqua, Alcohol Denat., Alpha-Arbutin (2%), Retinol (0.5%), Salicylic Acid, Methylparaben, Parfum, Linalool, Limonene.",
  },
  {
    label: "Mẫu Siêu Thị 3: Nước ép trái cây (Có bảng Dinh Dưỡng Đường/Muối)",
    productName: "Nước Ép Trái Cây Hỗn Hợp Đóng Hộp",
    ingredients:
      "Nước ép táo cô đặc, Nước tinh khiết, Vitamin C. Thông tin dinh dưỡng trên 100ml: Năng lượng: 56 kcal, Đường tổng số: 13.2g, Natri: 28mg.",
  },
];

export default function TextIngredientsModal({
  visible,
  hasApiKey,
  onClose,
  onSubmitText,
  onSubmitBarcodeManual,
}: TextIngredientsModalProps) {
  const [activeSubTab, setActiveSubTab] = useState<"catalog" | "paste">(
    "catalog"
  );
  const [catalogQuery, setCatalogQuery] = useState("");
  const [productName, setProductName] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [manualBarcode, setManualBarcode] = useState("");

  const catalogMatches = searchCatalogByKeyword(catalogQuery);

  const handleSelectCatalogProduct = (item: VnCatalogProduct) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onSubmitText({
      productName: item.name,
      productCategory: item.category,
      ingredientsText: item.ingredientsText,
      nutritionFacts: item.nutritionFacts,
      preferOffline: true,
      isCatalogItem: true,
    });
    onClose();
  };

  const handleRunPaste = (preferOffline: boolean) => {
    if (ingredientsText.trim().length < 3) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onSubmitText({
      productName:
        productName.trim() || "Sản phẩm dán bảng thành phần (Online)",
      ingredientsText: ingredientsText.trim(),
      preferOffline,
    });
    onClose();
  };

  const handleLookupManualBarcode = () => {
    const clean = manualBarcode.replace(/[^\d]/g, "").trim();
    if (clean.length < 7) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onSubmitBarcodeManual(clean);
    onClose();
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
          <View style={styles.headerTitleWrap}>
            <View style={styles.headerIconBox}>
              <Ionicons name="search" size={18} color="#059669" />
            </View>
            <View>
              <Text style={styles.headerTitle}>
                Tra Cứu Offline & Dán Thành Phần
              </Text>
              <Text style={styles.headerSub}>
                Kho sản phẩm Việt Nam có sẵn • Dán mô tả Shopee • Mã vạch
              </Text>
            </View>
          </View>

          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#64748b" />
          </Pressable>
        </View>

        {/* Thanh chuyển Chế độ: Kho Sản Phẩm VN Có Sẵn <-> Dán Chữ / Nhập Mã Vạch */}
        <View style={styles.segmentedBar}>
          <Pressable
            onPress={() => setActiveSubTab("catalog")}
            style={[
              styles.segmentBtn,
              activeSubTab === "catalog" && styles.segmentBtnActive,
            ]}
          >
            <Ionicons
              name="storefront-outline"
              size={15}
              color={activeSubTab === "catalog" ? "#ffffff" : "#475569"}
            />
            <Text
              style={[
                styles.segmentText,
                activeSubTab === "catalog" && styles.segmentTextActive,
              ]}
            >
              Kho SP Việt Nam (Offline)
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveSubTab("paste")}
            style={[
              styles.segmentBtn,
              activeSubTab === "paste" && styles.segmentBtnActive,
            ]}
          >
            <Ionicons
              name="clipboard-outline"
              size={15}
              color={activeSubTab === "paste" ? "#ffffff" : "#475569"}
            />
            <Text
              style={[
                styles.segmentText,
                activeSubTab === "paste" && styles.segmentTextActive,
              ]}
            >
              Dán Chữ / Nhập Mã Vạch
            </Text>
          </Pressable>
        </View>

        {activeSubTab === "catalog" ? (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.searchBoxWrap}>
              <Ionicons name="search" size={18} color="#64748b" />
              <TextInput
                value={catalogQuery}
                onChangeText={setCatalogQuery}
                placeholder="Tìm tên: Vinamilk, Hảo Hảo, ChocoPie, Cetaphil, BHA, Obagi..."
                placeholderTextColor="#94a3b8"
                style={styles.searchBoxInput}
              />
              {catalogQuery.length > 0 && (
                <Pressable onPress={() => setCatalogQuery("")}>
                  <Ionicons name="close-circle" size={18} color="#94a3b8" />
                </Pressable>
              )}
            </View>

            <Text style={styles.catalogHint}>
              Chạm vào bất kỳ sản phẩm nào bên dưới để đối chiếu ngay với hồ sơ gia đình (chạy Offline 0.05s không cần mạng):
            </Text>

            <View style={{ gap: 9 }}>
              {catalogMatches.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelectCatalogProduct(item)}
                  style={styles.catalogRow}
                >
                  <View style={styles.catalogEmojiBox}>
                    <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.catalogBrand}>
                      {item.brand} • {item.category}
                    </Text>
                    <Text style={styles.catalogName}>{item.name}</Text>
                    <Text numberOfLines={1} style={styles.catalogIngPreview}>
                      {item.ingredientsText}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#059669" />
                </Pressable>
              ))}

              {catalogMatches.length === 0 && (
                <View style={styles.emptyCatalog}>
                  <Text style={styles.emptyCatalogText}>
                    Chưa có sẵn &ldquo;{catalogQuery}&rdquo; trong danh mục nhanh. Bạn hãy chuyển sang tab &ldquo;Dán Chữ / Nhập Mã Vạch&rdquo; để kiểm tra bất kỳ sản phẩm nào nhé!
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                📊 Tra nhanh bằng dãy số Mã Vạch (EAN-13 / UPC)
              </Text>
              <View style={styles.barcodeRow}>
                <TextInput
                  value={manualBarcode}
                  onChangeText={setManualBarcode}
                  placeholder="VD: 8934673100106 hoặc 3017620422003..."
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  maxLength={14}
                  style={styles.barcodeInput}
                />
                <Pressable
                  disabled={manualBarcode.replace(/[^\d]/g, "").length < 7}
                  onPress={handleLookupManualBarcode}
                  style={[
                    styles.barcodeBtn,
                    manualBarcode.replace(/[^\d]/g, "").length < 7 && {
                      opacity: 0.45,
                    },
                  ]}
                >
                  <Ionicons name="search" size={16} color="#ffffff" />
                  <Text style={styles.barcodeBtnText}>Tra mã</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>
                  📋 Copy & Dán bảng thành phần sản phẩm
                </Text>
                {ingredientsText.length > 0 && (
                  <Pressable
                    onPress={() => {
                      setIngredientsText("");
                      setProductName("");
                    }}
                  >
                    <Text style={styles.clearLink}>Xóa trắng</Text>
                  </Pressable>
                )}
              </View>

              <TextInput
                value={productName}
                onChangeText={setProductName}
                placeholder="Tên sản phẩm (tùy chọn, VD: Kem dưỡng Shopee)..."
                placeholderTextColor="#94a3b8"
                style={styles.nameInput}
              />

              <TextInput
                value={ingredientsText}
                onChangeText={setIngredientsText}
                placeholder="Dán đoạn chữ Thành phần / Ingredients copy từ Shopee, Lazada, TikTok Shop, Hasaki vào đây..."
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                style={styles.multilineInput}
              />

              <View style={{ gap: 6 }}>
                <Text style={styles.presetHeading}>
                  CHẠM ĐỂ ĐIỀN THỬ MÔ TẢ MUA HÀNG ONLINE:
                </Text>
                {ONLINE_SHOP_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.label}
                    onPress={() => {
                      setProductName(preset.productName);
                      setIngredientsText(preset.ingredients);
                    }}
                    style={styles.presetBtn}
                  >
                    <Ionicons name="copy-outline" size={14} color="#059669" />
                    <Text style={styles.presetBtnText}>{preset.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ gap: 9, marginTop: 4 }}>
                <Pressable
                  disabled={ingredientsText.trim().length < 3}
                  onPress={() => handleRunPaste(true)}
                  style={[
                    styles.offlineBtn,
                    ingredientsText.trim().length < 3 && { opacity: 0.45 },
                  ]}
                >
                  <Ionicons name="flash" size={18} color="#ffffff" />
                  <Text style={styles.offlineBtnText}>
                    Quét Offline Tức Thì (&lt;0.1s • Hơn 200 Chất & INS)
                  </Text>
                </Pressable>

                {hasApiKey && (
                  <Pressable
                    disabled={ingredientsText.trim().length < 3}
                    onPress={() => handleRunPaste(false)}
                    style={[
                      styles.aiTextBtn,
                      ingredientsText.trim().length < 3 && { opacity: 0.45 },
                    ]}
                  >
                    <Ionicons name="sparkles" size={17} color="#065f46" />
                    <Text style={styles.aiTextBtnText}>
                      Phân Tích Chuyên Sâu Bằng Gemini AI
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </ScrollView>
        )}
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
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  headerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#ecfdf5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  headerSub: {
    fontSize: 11.5,
    color: "#64748b",
  },
  closeBtn: {
    padding: 6,
  },
  segmentedBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
  },
  segmentBtnActive: {
    backgroundColor: "#059669",
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#475569",
  },
  segmentTextActive: {
    color: "#ffffff",
    fontWeight: "800",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  searchBoxWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 15,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  searchBoxInput: {
    flex: 1,
    fontSize: 14,
    color: "#0f172a",
  },
  catalogHint: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 17,
  },
  catalogRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  catalogEmojiBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#f0fdf4",
    alignItems: "center",
    justifyContent: "center",
  },
  catalogBrand: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#059669",
  },
  catalogName: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 1,
  },
  catalogIngPreview: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  emptyCatalog: {
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  emptyCatalogText: {
    fontSize: 12.5,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 11,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  clearLink: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e11d48",
  },
  barcodeRow: {
    flexDirection: "row",
    gap: 8,
  },
  barcodeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  barcodeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0f172a",
    paddingHorizontal: 15,
    borderRadius: 13,
    justifyContent: "center",
  },
  barcodeBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  nameInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13.5,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  multilineInput: {
    minHeight: 130,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 14,
    padding: 13,
    fontSize: 13.5,
    lineHeight: 20,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },
  presetHeading: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#94a3b8",
    letterSpacing: 0.4,
  },
  presetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#065f46",
    flex: 1,
  },
  offlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 14,
    borderRadius: 15,
  },
  offlineBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  aiTextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#6ee7b7",
    paddingVertical: 13,
    borderRadius: 15,
  },
  aiTextBtnText: {
    color: "#065f46",
    fontSize: 13.5,
    fontWeight: "800",
  },
});
