import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: { default: "FIASCO", template: "%s · FIASCO" },
  description: "Play. Connect. Compete. A premium gaming and social entertainment platform with games, community discussions, polls and events.",
  appleWebApp: { capable: true, title: "FIASCO", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#090711",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
