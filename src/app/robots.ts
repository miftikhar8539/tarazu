import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/home", "/invoices", "/stock", "/customers", "/admin", "/export"] }, sitemap: "https://tarazu-erp.vercel.app/sitemap.xml" };
}
