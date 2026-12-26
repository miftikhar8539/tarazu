import Link from "next/link";
export default function Missing() {
  return <div className="empty"><h1 className="h2">Nothing under this address</h1><div><p>It may have been deleted, or the link has a typing mistake.</p><Link className="btn" href="/home">Go to home</Link></div></div>;
}
