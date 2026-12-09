import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site-config";

/**
 * Sitemap dinâmico do Next.js (App Router).
 * Adicione novas rotas no array `routes` à medida que páginas forem publicadas.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const routes: Array<{
    path: string;
    priority: number;
    changeFrequency: "daily" | "weekly" | "monthly";
  }> = [
    { path: "/", priority: 1.0, changeFrequency: "weekly" },
    { path: "/sobre", priority: 0.8, changeFrequency: "monthly" },
    { path: "/sistemas", priority: 0.9, changeFrequency: "weekly" },
    { path: "/contato", priority: 0.7, changeFrequency: "monthly" },
  ];

  const now = new Date();

  return routes.map(({ path, priority, changeFrequency }) => ({
    url: `${siteConfig.url}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
}
