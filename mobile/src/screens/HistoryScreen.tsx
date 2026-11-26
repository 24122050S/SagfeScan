import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ScanHistoryItem, ScanStatus } from "../types/safescan";
import { MAX_HISTORY_ITEMS } from "../lib/storage";

interface HistoryScreenProps {
  history: ScanHistoryItem[];
  onSelectItem: (item: ScanHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onGoToScan: () => void;
}

type FilterKey = "ALL" | ScanStatus;

const BADGE_MAP: Record<
  ScanStatus,
  { label: string; bg: string; text: string }
> = {
  RED: { label: "ĐỎ • Xung đột", bg: "#ffe4e6", text: "#9f1239" },
  YELLOW: { label: "VÀNG • Lưu ý", bg: "#fef3c7", text: "#92400e" },
  GREEN: { label: "XANH • An toàn", bg: "#d1fae5", text: "#065f46" },
};

export default function HistoryScreen({
  history,
  onSelectItem,
  onDeleteItem,
  onClearAll,
  onGoToScan,
}: HistoryScreenProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterKey>("ALL");

  const filteredHistory = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return history.filter((item) => {
      if (statusFilter !== "ALL" && item.overall_status !== statusFilter) {
        return false;
      }
      if (!cleanQuery) return true;
      return (
        item.analysis.product_name.toLowerCase().includes(cleanQuery) ||
        item.target_label.toLowerCase().includes(cleanQuery) ||
        (item.analysis.product_category || "").toLowerCase().includes(cleanQuery)
      );
    });
  }, [history, query, statusFilter]);

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  const confirmClearAll = () => {
    Alert.alert(
      "Xóa toàn bộ lịch sử?",
      "Tất cả lịch sử quét lưu trên điện thoại sẽ bị xóa.",
      [
        { text: "Hủy", style: "cancel" },
        { text: "Xóa hết", style: "destructive", onPress: onClearAll },
      ]
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.headerCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            Lịch Sử {MAX_HISTORY_ITEMS} Lần Quét Gần Nhất
          </Text>
          <Text style={styles.headerSubtitle}>
            Mở xem lại đầy đủ ngay cả khi đi siêu thị tầng hầm mất sóng 4G/Wi-Fi.
          </Text>
        </View>

        {history.length > 0 && (
          <>
            {/* Ô tìm kiếm & Bộ lọc trạng thái */}
            <View style={styles.searchWrap}>
              <Ionicons name="search" size={17} color="#64748b" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Tìm sản phẩm đã quét..."
                placeholderTextColor="#94a3b8"
                style={styles.searchInput}
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery("")}>
                  <Ionicons name="close-circle" size={17} color="#94a3b8" />
                </Pressable>
              )}
            </View>

            <View style={styles.filterRow}>
              {(
                [
                  { key: "ALL", label: `Tất cả (${history.length})` },
                  {
                    key: "GREEN",
                    label: `🟢 Xanh (${
                      history.filter((x) => x.overall_status === "GREEN").length
                    })`,
                  },
                  {
                    key: "YELLOW",
                    label: `🟡 Vàng (${
                      history.filter((x) => x.overall_status === "YELLOW")
                        .length
                    })`,
                  },
                  {
                    key: "RED",
                    label: `🔴 Đỏ (${
                      history.filter((x) => x.overall_status === "RED").length
                    })`,
                  },
                ] as Array<{ key: FilterKey; label: string }>
              ).map((f) => {
                const active = statusFilter === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setStatusFilter(f.key)}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable onPress={confirmClearAll} style={styles.clearBtn}>
              <Ionicons name="trash-outline" size={15} color="#be123c" />
              <Text style={styles.clearBtnText}>Xóa tất cả lịch sử</Text>
            </Pressable>
          </>
        )}
      </View>

      {history.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="time-outline" size={30} color="#94a3b8" />
          </View>
          <Text style={styles.emptyTitle}>Chưa có lịch sử quét nào</Text>
          <Text style={styles.emptyDesc}>
            Mọi sản phẩm bạn chụp, quét mã vạch hoặc tra cứu sẽ tự động lưu tại đây (tối đa {MAX_HISTORY_ITEMS} sản phẩm).
          </Text>
          <Pressable onPress={onGoToScan} style={styles.scanNowBtn}>
            <Text style={styles.scanNowBtnText}>Quét sản phẩm đầu tiên</Text>
          </Pressable>
        </View>
      ) : filteredHistory.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Không có kết quả trùng khớp</Text>
          <Text style={styles.emptyDesc}>
            Hãy thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc &ldquo;Tất cả&rdquo;.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {filteredHistory.map((item) => {
            const badge = BADGE_MAP[item.overall_status] || BADGE_MAP.GREEN;
            return (
              <View key={item.id} style={styles.itemCard}>
                <Pressable
                  onPress={() => onSelectItem(item)}
                  style={styles.itemMainPress}
                >
                  {item.thumbnail_uri ? (
                    <Image
                      source={{ uri: item.thumbnail_uri }}
                      style={styles.thumb}
                    />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons
                        name="pricetag-outline"
                        size={20}
                        color="#64748b"
                      />
                    </View>
                  )}

                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.badgeRow}>
                      <View
                        style={[styles.badgePill, { backgroundColor: badge.bg }]}
                      >
                        <Text
                          style={[styles.badgePillText, { color: badge.text }]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                      <Text numberOfLines={1} style={styles.targetText}>
                        {item.target_label}
                      </Text>
                    </View>

                    <Text numberOfLines={1} style={styles.productName}>
                      {item.analysis.product_name}
                    </Text>
                    <Text style={styles.timestampText}>
                      {formatTime(item.timestamp)}
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#94a3b8"
                  />
                </Pressable>

                <Pressable
                  onPress={() => onDeleteItem(item.id)}
                  style={styles.deleteBtn}
                >
                  <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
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
    gap: 12,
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: "#0f172a",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  filterChipActive: {
    backgroundColor: "#0f172a",
    borderColor: "#0f172a",
  },
  filterChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#475569",
  },
  filterChipTextActive: {
    color: "#ffffff",
  },
  clearBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#fecdd3",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#be123c",
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 32,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    gap: 10,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0f172a",
  },
  emptyDesc: {
    fontSize: 12.5,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  scanNowBtn: {
    marginTop: 6,
    backgroundColor: "#059669",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
  },
  scanNowBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 6,
  },
  itemMainPress: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  thumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
  },
  thumbPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  targetText: {
    flex: 1,
    fontSize: 11,
    color: "#64748b",
  },
  productName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  timestampText: {
    fontSize: 11,
    color: "#94a3b8",
  },
  deleteBtn: {
    padding: 8,
  },
});
