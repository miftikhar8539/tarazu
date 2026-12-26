# Tarazu

A small ERP for shops and wholesalers: stock, invoices, payments, customers and an admin panel. Built with Next.js, TypeScript and PostgreSQL.

**Live demo: https://tarazu-erp.vercel.app** Open it as owner or as staff, no account needed. The data is made up and goes back to the start once a day.

*Tarazu* is the Urdu word for a scale. The scale on the screen hangs to one side while an invoice is unpaid and is level when it is settled.

## What it does

| | Staff | Owner |
| --- | --- | --- |
| Write invoices, take payments, add customers, book arriving goods | Yes | Yes |
| See purchase costs, change products and prices | No | Yes |
| Correct a count, cancel an invoice, remove a payment | No | Yes |
| People, company settings, activity list, CSV export | No | Yes |

Issuing an invoice gives it a number, takes the goods out of stock and writes a line in the stock book, all in one transaction.

## Decisions worth a look

- **No overselling.** The product rows are locked while an invoice is issued, always in the same order. The database also refuses a stock below zero. See [`src/server/invoices.ts`](src/server/invoices.ts).
- **Money is whole paisa.** No floating point. Tax is rounded once per invoice.
- **The browser is not trusted.** Prices are read on the server, and every page and action checks the role again. Hiding a link is not protection.
- **Old invoices stay as they were.** Name, unit and price are copied into the invoice line.
- **Sessions can be ended.** The cookie holds a random token, the database only its SHA-256 fingerprint. A new password or role logs that person out everywhere. Passwords use Argon2id.
- **Strict content policy.** A one-time code per request, set in [`src/proxy.ts`](src/proxy.ts).
- **Tests run on PostgreSQL.** [PGlite](https://pglite.dev) starts one in memory for every test, so there is nothing to install.

## Run it on your computer

You need Node 22 or newer. No database server is needed.

```bash
npm install
cp .env.example .env.local
npm run db          # local database, keep this window open
npm run db:setup    # tables and sample data, in a second window
npm run dev
```

Open http://localhost:3000 and choose "Open as owner".

| Command | What it does |
| --- | --- |
| `npm test` | All tests |
| `npm run types` and `npm run lint` | Type check and lint |
| `npm run db:generate` | New migration after a change in `src/db/schema.ts` |
| `npm run add-owner -- "Name" email@example.com` | First owner of an installation without demo data |

## Put it online

It runs on Vercel with a Neon PostgreSQL database. Connect the database to the project, which sets `DATABASE_URL`, and deploy. Every build updates the tables first. With `DEMO=true` the site shows the demo buttons and goes back to the sample data once a day. For a normal installation remove `DEMO` from `vercel.json` and run `npm run add-owner`.

## Fonts

Anton and Archivo, both under the SIL Open Font License. The licence texts are in `src/fonts`.
