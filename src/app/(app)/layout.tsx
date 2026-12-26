import Link from "next/link";
import type { ReactNode } from "react";
import { logOut } from "@/app/login/actions";
import { Nav } from "@/components/nav";
import { isDemo, requireUser } from "@/server/session";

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
      <main id="main" className="wrap">
        {children}
        {isDemo() && <p className="shared">Demo with sample data. Other visitors can see what you type, so use no real names or numbers. It starts fresh every day.</p>}
      </main>
    </div>
  );
}
