import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TTIE — Luyện IELTS Academic Writing & Speaking",
  description:
    "Nền tảng tự học IELTS Academic Writing & Speaking với Gemini AI theo mô hình BYOK.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
