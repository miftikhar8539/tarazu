import { csv, csvFile } from "@/lib/csv";
import { today } from "@/lib/format";
import { exportProducts } from "@/server/read";
import { requireOwner } from "@/server/session";

export async function GET() {
  await requireOwner();
  const rows = await exportProducts();
  return csvFile(`stock-${today()}.csv`, csv(
    ["Code", "Product", "Counted in", "Price", "Cost", "In stock", "Warn at", "Sold"],
    rows.map((r) => [r.code, r.name, r.unit, r.price / 100, r.cost / 100, r.stock, r.reorderAt, r.active ? "yes" : "no"]),
  ));
}
