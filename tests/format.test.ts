import { describe, expect, it } from "vitest";
import { csv } from "@/lib/csv";
import { addDays, daysLate, money, taxOn, today, toPaisa } from "@/lib/format";

describe("money", () => {
  it("reads what people type", () => {
    expect(toPaisa("1,250.5")).toBe(125050);
    expect(toPaisa(" 1250 ")).toBe(125000);
    expect(toPaisa("0.05")).toBe(5);
  });
  it("refuses what is not a sum", () => {
    for (const text of ["", "abc", "-5", "1.234", "1e5", "99999999", "٥٠"]) expect(toPaisa(text)).toBeNull();
  });
  it("prints rupees and shows paisa only when there are any", () => {
    expect(money(125000)).toBe("Rs 1,250");
    expect(money(125050)).toBe("Rs 1,250.50");
    expect(money(-500)).toBe("-Rs 5");
  });
  it("rounds tax half up without floating point", () => {
    expect(taxOn(1005, 1000)).toBe(101);
    expect(taxOn(58_000_00, 1800)).toBe(10_440_00);
    expect(taxOn(333, 0)).toBe(0);
  });
});

describe("dates", () => {
  it("uses the day in the shop, not on the server", () => {
    expect(today(new Date("2026-12-31T20:30:00Z"))).toBe("2027-01-01");
  });
  it("counts over the end of a month and a year", () => {
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
    expect(daysLate("2026-12-25", "2027-01-02")).toBe(8);
  });
});

describe("export", () => {
  it("quotes text and disarms formulas", () => {
    expect(csv(["Name", "Sum"], [['Say "hi", Ali', -5], ["=HYPERLINK(1)", 2], ["@cmd", null]]))
      .toBe('\uFEFFName,Sum\r\n"Say ""hi"", Ali",-5\r\n\'=HYPERLINK(1),2\r\n\'@cmd,\r\n');
  });
});
