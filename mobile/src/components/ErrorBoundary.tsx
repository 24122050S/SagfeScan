import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onResetApp?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  showDetails: boolean;
}

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: "",
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || "Lỗi hiển thị không xác định.",
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error("[SafeScan ErrorBoundary]:", error, errorInfo);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: "", showDetails: false });
    this.props.onResetApp?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="medkit-outline" size={34} color="#059669" />
          </View>

          <Text style={styles.title}>Ứng Dụng Đã Tự Chặn Một Sự Cố</Text>
          <Text style={styles.desc}>
            SafeScan AI vừa gặp lỗi hiển thị tạm thời nhưng toàn bộ hồ sơ sức khỏe và lịch sử quét trên điện thoại của bạn vẫn an toàn.
          </Text>

          <Pressable onPress={this.handleRecover} style={styles.primaryBtn}>
            <Ionicons name="refresh" size={18} color="#ffffff" />
            <Text style={styles.primaryBtnText}>Khôi Phục Màn Hình Ngay</Text>
          </Pressable>

          <Pressable
            onPress={() =>
              this.setState((prev) => ({ showDetails: !prev.showDetails }))
            }
            style={styles.detailToggle}
          >
            <Text style={styles.detailToggleText}>
              {this.state.showDetails ? "Ẩn chi tiết kỹ thuật" : "Xem chi tiết kỹ thuật"}
            </Text>
          </Pressable>

          {this.state.showDetails && (
            <ScrollView style={styles.errorBox}>
              <Text style={styles.errorCode}>{this.state.errorMessage}</Text>
            </ScrollView>
          )}
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#f8fafc",
    justifyContent: "center",
    padding: 22,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 26,
    padding: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    gap: 14,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: "#ecfdf5",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
    color: "#0f172a",
    textAlign: "center",
  },
  desc: {
    fontSize: 13.5,
    color: "#475569",
    textAlign: "center",
    lineHeight: 20,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 16,
    width: "100%",
    marginTop: 4,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 14.5,
    fontWeight: "800",
  },
  detailToggle: {
    paddingVertical: 4,
  },
  detailToggleText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  errorBox: {
    maxHeight: 110,
    width: "100%",
    backgroundColor: "#0f172a",
    borderRadius: 12,
    padding: 12,
  },
  errorCode: {
    color: "#fca5a5",
    fontSize: 11.5,
  },
});
