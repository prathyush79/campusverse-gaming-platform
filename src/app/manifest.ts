import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
  name: "FIASCO — Your Campus. Your Chaos. Your World.",
  short_name: "FIASCO",
    description: "Your campus. Your games. Your competition.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#070908",
    theme_color: "#070908",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
