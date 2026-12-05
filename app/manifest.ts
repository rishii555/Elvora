import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Elvora Business Management & Billing",
    short_name: "Elvora",
    description: "Universal business management, precision GST billing, counter POS and real-time inventory platform.",
    start_url: "/",
    display: "standalone",
    background_color: "#EBE9E5",
    theme_color: "#3A6B4C",
    icons: [
      {
        src: "/icon-192.png?v=3",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png?v=3",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon.png?v=3",
        sizes: "96x96",
        type: "image/png",
      },
    ],
  };
}
