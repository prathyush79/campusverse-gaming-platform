import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: { default: "Campusverse", template: "%s · Campusverse" },
  description: "Your campus. Your games. Your community. Play Chess and Hand Cricket, join discussions, vote in polls and discover campus events.",
  appleWebApp: { capable: true, title: "Campusverse", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#070908",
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
