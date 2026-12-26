"use client";

import { useState } from "react";
import { money } from "@/lib/format";
import { Beam } from "./beam";

const TOTAL = 118_000_00;

/** The idea of the whole program in one picture: the scale is level when the invoice is paid. */
export function HeroScale() {
  const [paid, setPaid] = useState(0);
  const owed = TOTAL - paid;
  return (
    <div className="hero-scale">
      <Beam invoiced={TOTAL} paid={paid} />
      <div className="tell">
        <p aria-live="polite"><strong>{owed ? money(owed) : "Settled"}</strong><span>{owed ? "still owed on this invoice" : "nothing left to pay"}</span></p>
        <button type="button" className="btn light small" onClick={() => setPaid(owed ? paid + TOTAL / 2 : 0)}>{owed ? `Take ${money(TOTAL / 2)}` : "Start again"}</button>
      </div>
    </div>
  );
}
