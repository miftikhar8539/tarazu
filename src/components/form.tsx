"use client";

import { createContext, type ReactNode, useActionState, useContext, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { State } from "@/lib/form";

type Action = (state: State, form: FormData) => Promise<State>;
const Answer = createContext<State>(null);

/** A form that keeps what was typed, shows each mistake at its field and moves the cursor there. */
export function Form({ action, children, className = "form", reset = false }: { action: Action; children: ReactNode; className?: string; reset?: boolean }) {
  const [state, send] = useActionState(action, null);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.fields) box.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    if (state?.done && reset) box.current?.reset();
  }, [state, reset]);
  return (
    <form ref={box} action={send} className={className} noValidate>
      <Answer value={state}>
        {state?.error && <p className="notice bad" role="alert">{state.error}</p>}
        {state?.done && <p className="notice good" role="status" key={state.at}>{state.done}</p>}
        {children}
      </Answer>
    </form>
  );
}

type FieldProps = {
  label: string; name: string; value?: string | number; hint?: string; type?: string; inputMode?: "decimal" | "numeric" | "tel" | "email";
  autoComplete?: string; max?: string; options?: { value: string | number; label: string }[]; prefix?: string; optional?: boolean;
};

export function Field({ label, name, value = "", hint, type = "text", options, prefix, optional, ...rest }: FieldProps) {
  const state = useContext(Answer);
  const id = useId();
  const mistake = state?.fields?.[name];
  const start = state?.values?.[name] ?? value;
  const shared = {
    id, name, "aria-invalid": mistake ? true : undefined, "aria-describedby": mistake || hint ? `${id}-note` : undefined, ...rest,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional && <span> (optional)</span>}</label>
      {options ? (
        <select {...shared} key={String(start)} defaultValue={start}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      ) : prefix ? (
        <div className="affix"><span aria-hidden>{prefix}</span><input {...shared} type={type} defaultValue={start} /></div>
      ) : (
        <input {...shared} type={type} defaultValue={start} />
      )}
      {(mistake || hint) && <p id={`${id}-note`} className={mistake ? "mistake" : "hint"}>{mistake ?? hint}</p>}
    </div>
  );
}

export function Check({ label, name, value }: { label: string; name: string; value: boolean }) {
  const state = useContext(Answer);
  const start = state?.values ? state.values[name] === "on" : value;
  return <label className="check"><input type="checkbox" name={name} key={String(start)} defaultChecked={start} />{label}</label>;
}

export function Submit({ children, className = "btn", name, value }: { children: ReactNode; className?: string; name?: string; value?: string }) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!name || data?.get(name) === value);
  return <button className={`${className}${mine ? " busy" : ""}`} disabled={pending} name={name} value={value}>{children}</button>;
}

/** For steps that are hard to undo: the button fills while it is held. Keyboard users press Enter twice. */
export function Hold({ action, fields, children }: { action: Action; fields: Record<string, string | number>; children: string }) {
  const [state, send, pending] = useActionState(action, null);
  const [mode, setMode] = useState<"idle" | "holding" | "sure">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const stop = () => { clearTimeout(timer.current); setMode((m) => (m === "holding" ? "idle" : m)); };
  const twice = () => { if (mode === "sure") { setMode("idle"); form.current?.requestSubmit(); } else setMode("sure"); };
  return (
    <form action={send} ref={form} className="holder">
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <button
        type="button" disabled={pending} className={`btn hold small${mode === "holding" ? " on" : ""}`}
        onPointerDown={(e) => { if (e.button === 0) { setMode("holding"); timer.current = setTimeout(() => { setMode("idle"); form.current?.requestSubmit(); }, 900); } }}
        onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          if (!e.repeat) twice();
        }}
        // Screen readers and voice control send a click without a pointer.
        onClick={(e) => { if (e.detail === 0) twice(); }}
        onBlur={() => setMode("idle")}
      ><span>{pending ? "One moment" : mode === "sure" ? "Press again to confirm" : children}</span></button>
      {state?.error && <p className="mistake" role="alert">{state.error}</p>}
    </form>
  );
}
