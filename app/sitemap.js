// 사이트맵: 검색 엔진에 알릴 공개 화면
import { SITE } from "@/config/siteInfo";

export default function sitemap() {
  const now = new Date();
  return [
    { url: `${SITE.url}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/tools/timer`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE.url}/tools/seat`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE.url}/tools/random`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE.url}/guide`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE.url}/guide/seat`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE.url}/demo`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE.url}/auth/signup`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE.url}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
