import type { CSSProperties } from "react";

/**
 * The scale from the name. Left is what was invoiced, right is what was paid.
 * It hangs to the left while money is owed and is level when the invoice is settled.
 */
export function Beam({ invoiced, paid, className = "" }: { invoiced: number; paid: number; className?: string }) {
  const share = invoiced > 0 ? Math.min(1, paid / invoiced) : 1;
  const style = { "--tilt": -13 * (1 - share), "--share": share } as CSSProperties;
  return (
    <svg className={`beam ${className}`} style={style} viewBox="0 0 440 250" aria-hidden focusable="false">
      <path className="post" d="M214 58h12v164h54v12H160v-12h54z" />
      <g className="arm">
        <path className="bar" d="M40 53h360v10H40z" />
        {[40, 400].map((x) => (
          <g key={x} style={{ transformOrigin: `${x}px 58px` }} className={x === 40 ? "pan left" : "pan right"}>
            <path className="cord" d={`M${x} 58l-36 98M${x} 58l36 98`} />
            <path className="load" d={`M${x - 26} 100h52v56h-52z`} />
            <path className="bar" d={`M${x - 40} 156h80v8h-80z`} />
          </g>
        ))}
      </g>
      <path className="cap" d="M220 40l18 18-18 18-18-18z" />
    </svg>
  );
}
