import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PayGuard | BEP-736 Hybrid PQ Gateway",
  description: "BNB Chain BEP-736 Post-Quantum Security Intelligence Cockpit",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#ffffff] text-[#0f1b3d] antialiased">
        {children}
      </body>
    </html>
  );
}

