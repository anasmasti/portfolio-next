import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/about", "/projects", "/skills", "/youtube", "/contact"].map(
    (path) => ({
      url: `https://anasmasti.com${path}`,
      changeFrequency: "monthly",
      priority: path ? 0.7 : 1,
    })
  );
}
