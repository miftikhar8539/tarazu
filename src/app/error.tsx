"use client";
export default function Broken({ reset }: { reset: () => void }) {
  return <main id="main" className="wrap"><div className="empty"><h1 className="h2">Something broke on our side</h1><div><p>Your last step may not be saved. Try again, and check the list before you enter it twice.</p><button className="btn" onClick={reset}>Try again</button></div></div></main>;
}
