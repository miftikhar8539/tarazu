import { Check, Field, Form, Submit } from "@/components/form";
import { plain } from "@/lib/format";
import { saveProductAction } from "./actions";

type Product = { id: number; name: string; code: string; unit: string; price: number; cost: number; reorderAt: number; active: boolean };

export function ProductForm({ product }: { product?: Product }) {
  return (
    <Form action={saveProductAction}>
      {product && <input type="hidden" name="id" value={product.id} />}
      <Field label="Name" name="name" value={product?.name} />
      <div className="pair">
        <Field label="Code" name="code" value={product?.code} hint="Short and unique. A barcode number works too." autoComplete="off" />
        <Field label="Counted in" name="unit" value={product?.unit ?? "pieces"} />
      </div>
      <div className="pair">
        <Field label="Selling price" name="price" prefix="Rs" inputMode="decimal" value={product && plain(product.price)} />
        <Field label="What it costs you" name="cost" prefix="Rs" inputMode="decimal" value={product && plain(product.cost)} hint="Only owners see this." />
      </div>
      <Field label="Warn me when this many are left" name="reorderAt" inputMode="numeric" value={product?.reorderAt ?? 10} />
      {product ? <Check label="We still sell this" name="active" value={product.active} /> : <input type="hidden" name="active" value="on" />}
      <Submit>{product ? "Save changes" : "Add product"}</Submit>
    </Form>
  );
}
