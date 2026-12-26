import Link from "next/link";
import type { ReactNode } from "react";
import { logOut } from "@/app/login/actions";
import { Nav } from "@/components/nav";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <div className="app">
      <header className="bar">
        <div className="wrap">
          <Link href="/home" className="mark" aria-label="Tarazu, home">Tarazu</Link>
          <Nav owner={user.role === "owner"} />
          <form action={logOut} className="me"><span>{user.name}<small>{user.role === "owner" ? "Owner" : "Staff"}</small></span><button className="plain">Log out</button></form>
        </div>
      </header>
      <main id="main" className="wrap">{children}</main>
    </div>
  );
}
