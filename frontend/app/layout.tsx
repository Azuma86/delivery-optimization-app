import "./globals.css";
import "leaflet/dist/leaflet.css";

import type { Metadata } from "next";
import { ReactNode } from "react";

export const metadata: Metadata = {
  title: "配送計画アプリ",
  description: "拠点・配送先・車両を地図上で設定して配送計画を作成する実用向け Web アプリ"
};

type RootLayoutProps = {
  children: ReactNode;
};

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
