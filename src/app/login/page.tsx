import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoButtons } from "@/components/demo-buttons";
import { Field, Form, Submit } from "@/components/form";
import { currentUser, isDemo } from "@/server/session";
import { logInAction } from "./actions";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default async function Login() {
  if (await currentUser()) redirect("/home");
  return (
    <main id="main" className="login">
      <div className="side"><Link href="/" className="mark light">Tarazu</Link></div>
      <div className="box">
        <h1>Log in</h1>
        {isDemo() && <div className="demo"><p>This is a demo with sample data. Look around without an account. Everything goes back to the start every night.</p><DemoButtons /></div>}
        <Form action={logInAction}>
          <Field label="Email" name="email" type="email" autoComplete="username" />
          <Field label="Password" name="password" type="password" autoComplete="current-password" />
          <Submit className="btn line">Log in</Submit>
        </Form>
        <p className="hint">Forgot your password? The owner of the account can set a new one for you.</p>
      </div>
    </main>
  );
}
