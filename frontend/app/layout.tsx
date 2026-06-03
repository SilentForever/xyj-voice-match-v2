import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "声临其境 · 西游记",
  description: "音色辨识与角色匹配",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
