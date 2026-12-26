import type { Metadata } from "next";
import Link from "next/link";
import { listQuery, Pages } from "@/components/parts";
import { niceTime } from "@/lib/format";
import { listActivity } from "@/server/read";
import { requireOwner } from "@/server/session";

export const metadata: Metadata = { title: "Activity" };

export default async function Activity({ searchParams }: PageProps<"/admin/activity">) {
  await requireOwner();
  const { page } = await listQuery(searchParams);
  const list = await listActivity(page);
  return (
    <section>
      <h2>Who did what</h2>
      {list.length ? (
        <ol className="log">
          {list.map(({ entry }) => (
            <li key={entry.id}><time dateTime={entry.createdAt.toISOString()}>{niceTime(entry.createdAt)}</time><p><strong>{entry.who}</strong> {entry.link ? <Link href={entry.link}>{entry.what}</Link> : entry.what}</p></li>
          ))}
        </ol>
      ) : <p className="fine">Nothing has happened yet.</p>}
      <Pages base="/admin/activity" page={page} total={list[0]?.total ?? 0} per={40} query={{}} />
    </section>
  );
}
