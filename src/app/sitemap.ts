import type { MetadataRoute } from "next";
import { courses } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { isStaticCourseOnSale } from "@/lib/sale-policy";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/courses", "/about", "/faq", "/privacy", "/terms"].map((path) => ({
    url: `${SITE_URL}${path}`,
  }));
  // Only courses that are on sale; closed ones stay reachable for their
  // students but aren't advertised to search engines.
  const coursePages = courses
    .filter((c) => isStaticCourseOnSale(c.id))
    .map((c) => ({
      url: `${SITE_URL}/courses/${c.id}`,
    }));
  return [...pages, ...coursePages];
}
