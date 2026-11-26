import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { SmartSwapRecommendation } from "../types/safescan";
import { recordAffiliateClick } from "../lib/storage";

interface SmartSwapSectionProps {
  swaps: SmartSwapRecommendation[];
  isRedAlert?: boolean;
}

export default function SmartSwapSection({
  swaps,
  isRedAlert = true,
}: SmartSwapSectionProps) {
  if (!swaps || swaps.length === 0) return null;

  const handleOpenAffiliate = async (
    item: SmartSwapRecommendation,
    platform: "shopee" | "lazada"
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    recordAffiliateClick(item.id, platform).catch(() => {});
    const targetUrl =
      platform === "shopee" ? item.shopeeMallUrl : item.lazadaMallUrl;
    try {
      await Linking.openURL(targetUrl);
    } catch {
      // ignore
    }
  };

  return (
    <View style={styles.containerCard}>
      {/* Tiêu đề Smart Swap */}
      <View style={styles.headerRow}>
        <View style={styles.headerIconBadge}>
          <Ionicons name="swap-horizontal" size={19} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={styles.headerTitle}>Smart Swap — Đổi Món An Toàn</Text>
            <View style={styles.greenVerifiedTag}>
              <Text style={styles.greenVerifiedTagText}>100% XANH</Text>
            </View>
          </View>
          <Text style={styles.headerSubtitle}>
            {isRedAlert
              ? "Thay cho món Đèn Đỏ bên trên, đây là các sản phẩm cùng loại KHÔNG chứa chất kích ứng của bạn:"
              : "Gợi ý các lựa chọn lành tính hơn, đạt chuẩn XANH cho toàn bộ hồ sơ đang chọn:"}
          </Text>
        </View>
      </View>

      {/* Danh sách 2 - 3 sản phẩm thay thế */}
      <View style={{ gap: 12 }}>
        {swaps.map((item) => (
          <View key={item.id} style={styles.swapItemCard}>
            <View style={styles.itemTopRow}>
              <View style={styles.emojiBox}>
                <Text style={{ fontSize: 24 }}>{item.emoji}</Text>
              </View>

              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.brandPriceRow}>
                  <Text style={styles.brandText}>{item.brand}</Text>
                  <Text style={styles.priceHintText}>{item.priceHint}</Text>
                </View>
                <Text style={styles.productNameText}>{item.name}</Text>
              </View>
            </View>

            {/* Lý do an toàn */}
            <View style={styles.whySafeBox}>
              <Ionicons name="checkmark-circle" size={15} color="#059669" />
              <Text style={styles.whySafeText}>{item.whySafeSummary}</Text>
            </View>

            {/* Có bán tại chuỗi siêu thị / cửa hàng tại Việt Nam */}
            <View style={styles.retailRow}>
              <Ionicons name="location-outline" size={13} color="#64748b" />
              <Text style={styles.retailPrefix}>Dễ mua tại:</Text>
              <View style={styles.retailBadgesWrap}>
                {item.retailers.map((store) => (
                  <View key={store} style={styles.retailPill}>
                    <Text style={styles.retailPillText}>{store}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Nút Tiếp thị Liên kết Chính hãng: Shopee Mall & Lazada Mall */}
            <View style={styles.affiliateBtnsRow}>
              <Pressable
                onPress={() => handleOpenAffiliate(item, "shopee")}
                style={styles.shopeeBtn}
              >
                <Ionicons name="bag-check" size={15} color="#ffffff" />
                <Text style={styles.affiliateBtnText}>Shopee Mall</Text>
                <Ionicons name="open-outline" size={12} color="#ffedd5" />
              </Pressable>

              <Pressable
                onPress={() => handleOpenAffiliate(item, "lazada")}
                style={styles.lazadaBtn}
              >
                <Ionicons name="pricetag" size={14} color="#ffffff" />
                <Text style={styles.affiliateBtnText}>Lazada Mall</Text>
                <Ionicons name="open-outline" size={12} color="#e0e7ff" />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.affiliateDisclosure}>
        ✨ Mọi gợi ý Smart Swap đều được kiểm tra chéo 0% xung đột với hồ sơ của bạn. Mua qua liên kết gian hàng chính hãng Shopee Mall / Lazada Mall giúp duy trì SafeScan AI miễn phí cho cộng đồng.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  containerCard: {
    backgroundColor: "#f0fdf4",
    borderRadius: 24,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#6ee7b7",
    gap: 13,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  headerIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: "900",
    color: "#064e3b",
  },
  greenVerifiedTag: {
    backgroundColor: "#059669",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  greenVerifiedTagText: {
    color: "#ffffff",
    fontSize: 9.5,
    fontWeight: "900",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#047857",
    marginTop: 3,
    lineHeight: 17,
  },
  swapItemCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: "#d1fae5",
    gap: 10,
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  emojiBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#ecfdf5",
    alignItems: "center",
    justifyContent: "center",
  },
  brandPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  brandText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#059669",
  },
  priceHintText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
  },
  productNameText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0f172a",
    lineHeight: 18,
  },
  whySafeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 9,
  },
  whySafeText: {
    flex: 1,
    fontSize: 12,
    color: "#334155",
    lineHeight: 17,
  },
  retailRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
  },
  retailPrefix: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
  },
  retailBadgesWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  retailPill: {
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  retailPillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#334155",
  },
  affiliateBtnsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  shopeeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#ee4d2d",
    paddingVertical: 11,
    borderRadius: 12,
  },
  lazadaBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#1e1b4b",
    paddingVertical: 11,
    borderRadius: 12,
  },
  affiliateBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "800",
  },
  affiliateDisclosure: {
    fontSize: 10.5,
    color: "#047857",
    lineHeight: 15,
    textAlign: "center",
    opacity: 0.85,
  },
});
