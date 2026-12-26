import type { Metadata } from "next";
import { Check, Field, Form, Submit } from "@/components/form";
import { listPeople } from "@/server/read";
import { isDemo, requireOwner } from "@/server/session";
import { savePersonAction } from "../actions";

export const metadata: Metadata = { title: "People" };
const ROLES = [{ value: "staff", label: "Staff: sells and takes payments" }, { value: "owner", label: "Owner: everything" }];

export default async function People() {
  const me = await requireOwner();
  const people = await listPeople();
  return (
    <div className="two wide">
      <section>
        <h2>Who can log in</h2>
        <div className="folds">
          {people.map((p) => (
            <details key={`${p.id}-${p.name}-${p.role}-${p.active}`} className={`fold${p.active ? "" : " gone"}`}>
              <summary><strong>{p.name}{p.id === me.id && " (you)"}</strong><span>{p.email}</span><em>{p.active ? (p.role === "owner" ? "Owner" : "Staff") : "Closed"}</em></summary>
              <Form action={savePersonAction}>
                <input type="hidden" name="id" value={p.id} />
                <div className="pair"><Field label="Name" name="name" value={p.name} /><Field label="Email" name="email" type="email" value={p.email} /></div>
                <Field label="Role" name="role" value={p.role} options={ROLES} />
                <Field label="New password" name="password" type="password" autoComplete="new-password" hint="Leave empty to keep the old one. A new one logs the person out everywhere." optional />
                <Check label="May log in" name="active" value={p.active} />
                <Submit className="btn small">Save</Submit>
              </Form>
            </details>
          ))}
        </div>
      </section>
      <aside>
        <h2>Add a person</h2>
        <Form action={savePersonAction} reset>
          <input type="hidden" name="active" value="on" />
          <Field label="Name" name="name" />
          <Field label="Email" name="email" type="email" />
          <Field label="Role" name="role" options={ROLES} />
          <Field label="First password" name="password" type="password" autoComplete="new-password" hint={isDemo() ? "This is a demo. Do not use a password you use elsewhere." : "At least 10 characters with letters and numbers."} />
          <Submit>Add person</Submit>
        </Form>
      </aside>
    </div>
  );
}
