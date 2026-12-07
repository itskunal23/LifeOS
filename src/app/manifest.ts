import type { MetadataRoute } from "next";

// Added to the home screen, the game opens full screen, without the browser's bars.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LifeOS",
    short_name: "LifeOS",
    description: "A life simulation that starts at eighteen.",
    start_url: "/play",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
  };
}
