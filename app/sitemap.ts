import type { MetadataRoute } from "next";
import { places } from "../lib/catalog/places";
import { siteUrl } from "../lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", ...places.map(({ href }) => href)].map((path) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: "monthly",
    priority: path ? 0.7 : 1,
  }));
}
