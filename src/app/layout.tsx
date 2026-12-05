import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BrandSquad",
  description: "brandsquad.github.io",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full bg-black">
      <body className="h-full bg-black antialiased">{children}</body>
    </html>
  );
}
