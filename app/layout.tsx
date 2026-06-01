import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Last Week Wheel 🎡",
  description: "Add activities for our last week of school and spin the wheel!",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
