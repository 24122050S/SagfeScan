import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SafeScan AI — Quét Xung Đột Thành Phần Trong 3 Giây",
  description:
    "Ứng dụng PWA quét bảng thành phần mỹ phẩm, sữa và thực phẩm bằng AI. Cảnh báo Đỏ / Vàng / Xanh tức thì theo hồ sơ sức khỏe cá nhân & cả gia đình.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SafeScan AI",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-dvh bg-slate-50 text-slate-900 antialiased selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
