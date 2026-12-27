"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useData } from "@/lib/data-store";
import { cn, timeAgo } from "@/lib/cn";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const { ready, conversations, deleteConversation } = useData();
  const params = useParams<{ id?: string }>();
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const sorted = [...conversations].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteConversation(deleteTarget.id);
    if (params.id === deleteTarget.id) router.push("/chat");
    setDeleteTarget(null);
  };

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-background md:flex group-data-[history-hidden]/shell:hidden" aria-label="Conversations">
        <div className="p-3">
          <Link href="/chat"><Button variant="secondary" className="w-full justify-start"><MessageSquarePlus className="h-4 w-4" />New chat</Button></Link>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          {!ready && <div className="space-y-2 px-1 py-2" aria-label="Loading conversations">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-[8px] bg-surface-2" />)}</div>}
          {ready && sorted.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted">No conversations yet.</p>}
          {sorted.map((c) => (
            <div key={c.id} className={cn("group relative rounded-[8px]", params.id === c.id ? "bg-primary-soft" : "hover:bg-surface-2")}>
              <Link href={`/chat/${c.id}`} className="block px-3 py-2 pr-9">
                <p className={cn("truncate text-sm", params.id === c.id ? "font-medium text-primary-soft-fg" : "")}>{c.title}</p>
                <p className="text-[11px] text-muted">{timeAgo(c.updatedAt)}</p>
              </Link>
              <button
                aria-label={`Delete conversation ${c.title}`}
                onClick={() => setDeleteTarget({ id: c.id, title: c.title })}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1.5 text-muted opacity-0 transition-opacity hover:bg-danger/10 hover:text-danger focus:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete chat?"
        description={deleteTarget ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.` : undefined}
      >
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button type="button" variant="danger" onClick={confirmDelete}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
