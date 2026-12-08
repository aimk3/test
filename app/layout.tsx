import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "송도고등학교 알리미",
  description: "송도고 급식, 버스, 학사일정과 익명 건의함을 한곳에서 확인하세요.",
  icons: {
    icon: "/songdo-logo.svg",
    shortcut: "/songdo-logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
