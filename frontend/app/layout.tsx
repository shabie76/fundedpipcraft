import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Funded Quotex | Funding plans",
  description: "Explore funding plans and track cryptocurrency payment verification.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
