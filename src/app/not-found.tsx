import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Page not found" };
export default function NotFound() {
  return <main id="main" className="wrap"><div className="empty"><h1 className="h2">This page is not in the books</h1><div><p>The address may have a typing mistake.</p><Link className="btn" href="/">Go to the start</Link></div></div></main>;
}
