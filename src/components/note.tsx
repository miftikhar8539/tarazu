"use client";

import { useEffect } from "react";

const NOTES: Record<string, string> = {
  owner: "That page is for the owner. Log in as owner to see it.",
  issued: "Invoice issued. The goods are out of stock now.",
  draft: "Draft saved. Nothing left the stock yet.",
  saved: "Saved.",
  deleted: "Draft deleted.",
};

/** Shows what just happened. The word leaves the address at once, so the next action or a reload does not repeat it. */
export function Note({ note }: { note: string }) {
  const text = Object.hasOwn(NOTES, note) ? NOTES[note] : "";
  useEffect(() => {
    if (!text) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("note");
    window.history.replaceState(null, "", url);
  }, [text]);
  return text ? <p className={`notice ${note === "owner" ? "bad" : "good"}`} role="status">{text}</p> : null;
}
