import Link from "next/link";
import { DemoButtons } from "@/components/demo-buttons";
import { HeroScale } from "@/components/hero-scale";
import { isDemo } from "@/server/session";

const CAN = [
  ["Write invoices and take payments", true, true],
  ["Add customers and arriving goods", true, true],
  ["See what the goods cost you", false, true],
  ["Change prices and products", false, true],
  ["Cancel an invoice or remove a payment", false, true],
  ["Add people, see who did what, export everything", false, true],
] as const;

const HOW = [
  ["Can two people sell the last box at the same time?", "No. The product row is locked while an invoice is issued, so the second person waits and then reads how many are left. The database itself also refuses a stock below zero."],
  ["Where do the prices come from?", "From the products table, on the server. The browser only sends which product and how many. A changed price in the browser has no effect."],
  ["What about rounding?", "Money is kept in paisa as whole numbers. Tax is rounded once per invoice, so the lines, the tax and the total always add up."],
  ["What happens when I cancel an invoice?", "The goods return to the shelf and the number stays used. The stock book and the activity list show who did it and when."],
  ["How are the accounts protected?", "Passwords are hashed with Argon2, sessions can be ended from the server, five wrong tries lead to a wait, and every page checks the role again."],
];

export default function Start() {
  const demo = isDemo();
  return (
    <>
      <header className="top"><div className="wrap"><span className="mark">Tarazu</span><Link href="/login">Log in</Link></div></header>
      <main id="main">
        <section className="hero">
          <div className="wrap">
            <div>
              <h1>Stock, invoices and payments that add up</h1>
              <p>Tarazu is a small ERP for shops and wholesalers. Issue an invoice and the goods leave the stock by themselves. Record a payment and you see what is still owed.</p>
              {demo ? <DemoButtons /> : <Link className="btn red" href="/login">Log in</Link>}
            </div>
            <HeroScale />
          </div>
        </section>

        <section className="wrap part">
          <div className="intro"><h2>One sale, written down once</h2><p>Bilal sells 40 reams of paper. He fills in one invoice, and these four places are up to date.</p></div>
          <table className="trail">
            <thead><tr><th>Where</th><th>Before</th><th>After</th></tr></thead>
            <tbody>
              <tr><th scope="row">Stock of A4 paper</th><td>186 reams</td><td>146 reams</td></tr>
              <tr><th scope="row">Model Town Tuition owes you</th><td>Rs 0</td><td>Rs 68,440</td></tr>
              <tr><th scope="row">Next invoice number</th><td>1021</td><td>1022</td></tr>
              <tr><th scope="row">Activity</th><td>Empty</td><td>Bilal issued invoice 1021</td></tr>
            </tbody>
          </table>
        </section>

        <section className="blue">
          <div className="wrap part">
            <div className="intro"><h2>Staff sell, owners decide</h2><p>Two roles, checked on the server for every page and every button.</p></div>
            <table className="roles">
              <thead><tr><th>What</th><th>Staff</th><th>Owner</th></tr></thead>
              <tbody>{CAN.map(([what, staff, owner]) => <tr key={what}><th scope="row">{what}</th><td>{staff ? "Yes" : "No"}</td><td>{owner ? "Yes" : "No"}</td></tr>)}</tbody>
            </table>
          </div>
        </section>

        <section className="wrap part">
          <div className="intro"><h2>What keeps the numbers right</h2><p>Built with Next.js, TypeScript and PostgreSQL. The rules below have their own tests.</p></div>
          <div className="folds">{HOW.map(([q, a]) => <details className="fold" key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>
      </main>
      <footer className="foot"><div className="wrap"><span className="mark light">Tarazu</span><p>A project by <a href="https://muhammad-iftikhar.vercel.app/">Muhammad Iftikhar</a>. Sample data only. The one cookie keeps you logged in.</p></div></footer>
    </>
  );
}
