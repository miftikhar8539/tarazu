import { Field, Form, Submit } from "@/components/form";
import { saveCustomerAction } from "./actions";

export function CustomerForm({ customer }: { customer?: { id: number; name: string; phone: string; email: string; city: string } }) {
  return (
    <Form action={saveCustomerAction}>
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <Field label="Name of the person or business" name="name" value={customer?.name} />
      <div className="pair">
        <Field label="Phone" name="phone" type="tel" value={customer?.phone} optional />
        <Field label="City" name="city" value={customer?.city} optional />
      </div>
      <Field label="Email" name="email" type="email" value={customer?.email} optional />
      <Submit>{customer ? "Save changes" : "Add customer"}</Submit>
    </Form>
  );
}
