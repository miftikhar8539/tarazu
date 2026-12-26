"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/home", "Home"], ["/invoices", "Invoices"], ["/stock", "Stock"], ["/customers", "Customers"]] as const;

export function Nav({ owner }: { owner: boolean }) {
  const path = usePathname();
  const links = owner ? [...LINKS, ["/admin/people", "Admin"] as const] : LINKS;
  return (
    <nav className="nav" aria-label="Main">
      {links.map(([href, label]) => {
        const here = href.startsWith("/admin") ? path.startsWith("/admin") : path.startsWith(href);
        return <Link key={href} href={href} aria-current={here ? "page" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="filters" aria-label="Admin">
      {[["/admin/people", "People"], ["/admin/settings", "Company"], ["/admin/activity", "Activity"]].map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}

export const Print = () => <button className="btn line" type="button" onClick={() => window.print()}>Print</button>;
