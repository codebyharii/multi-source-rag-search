"use client";

import { useState } from "react";
import { CheckCircle2, ExternalLink, FileText, KeyRound, Lock, Mail, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { useData } from "@/lib/data-store";
import { useToast } from "@/lib/toast";
import { timeAgo } from "@/lib/cn";

const PRESETS = [
  { label: "Gmail", host: "imap.gmail.com" },
  { label: "Outlook", host: "outlook.office365.com" },
  { label: "Custom", host: "" },
];

export default function SourcesPage() {
  const { documents, emails, connectEmail, syncEmail, disconnectEmail } = useData();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: "", host: PRESETS[0].host, password: "" });
  const [connecting, setConnecting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const files = documents.filter((d) => d.sourceType === "file");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address.";
    if (!form.host.trim()) errs.host = "IMAP host is required.";
    if (!form.password) errs.password = "Enter your app password.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setConnecting(true);
    try {
      await connectEmail({ email: form.email.trim(), host: form.host.trim(), password: form.password });
      toast({ tone: "success", title: "Mailbox connected", description: "Initial sync started." });
      setOpen(false);
      setForm({ email: "", host: PRESETS[0].host, password: "" });
    } catch (err) {
      setErrors({ password: err instanceof Error ? err.message : "Could not connect the mailbox." });
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <PageHeader title="Sources" description="Everything Recall can search. Files and email are queried together in a single question." actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Connect email</Button>} />

      <Card className="mb-6 p-4 text-sm">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-foreground">How to generate an App Password (Gmail / IMAP)</p>
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Open Google App Passwords <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-muted">
              <li>
                Open <span className="font-medium text-foreground">Google Account → Security</span> and make sure{" "}
                <span className="font-medium text-foreground">2-Step Verification</span> is ON.
              </li>
              <li>
                Open <span className="font-medium text-foreground">App passwords</span>, enter a name like{" "}
                <span className="font-mono text-foreground">Recall</span>, and click <span className="font-medium text-foreground">Create</span>.
              </li>
              <li>
                Copy the <span className="font-medium text-foreground">16-character App Password</span> and paste it when clicking{" "}
                <span className="font-medium text-foreground">Connect email</span> (do not use your normal Gmail password).
              </li>
            </ol>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <Card className="p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-fg"><FileText className="h-5 w-5" /></div>
          <h2 className="mt-4 text-base font-bold">Uploaded files</h2>
          <p className="mt-1 text-sm text-muted">{files.length} files · {files.reduce((a, d) => a + d.chunks, 0)} chunks indexed</p>
          <div className="mt-4"><Badge tone="success"><CheckCircle2 className="h-3 w-3" />Always on</Badge></div>
        </Card>

        <div className="space-y-4">
          {emails.length === 0 ? (
            <Card><EmptyState icon={<Mail className="h-5 w-5" />} title="No mailbox connected" description="Connect an IMAP inbox to make your emails searchable alongside your documents." action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Connect email</Button>} /></Card>
          ) : emails.map((m) => (
            <Card key={m.id} className="animate-fade-up p-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-fg"><Mail className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-bold">{m.email}</h2>
                    <Badge tone={m.status === "syncing" ? "warning" : "success"}>{m.status === "syncing" ? "Syncing" : "Connected"}</Badge>
                  </div>
                  <p className="mt-1 font-mono text-xs text-muted">{m.host} · INBOX</p>
                  {m.status === "syncing" ? (
                    <div className="mt-3 max-w-xs"><Progress value={45} className="animate-pulse" /><p className="mt-1.5 text-xs text-muted">Fetching messages. This can take a minute for large inboxes.</p></div>
                  ) : (
                    <p className="mt-3 text-sm text-muted"><b className="text-foreground">{m.messageCount}</b> messages indexed · last synced {m.lastSyncedAt ? timeAgo(m.lastSyncedAt) : "never"}</p>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="sm" disabled={m.status === "syncing"} onClick={() => void syncEmail(m.id)}><RefreshCw className={`h-3.5 w-3.5 ${m.status === "syncing" ? "animate-spin" : ""}`} />Sync now</Button>
                  <Button variant="ghost" size="icon" aria-label={`Disconnect ${m.email}`} className="hover:text-danger" onClick={async () => { try { await disconnectEmail(m.id); toast({ title: "Mailbox disconnected", description: "Indexed messages were purged." }); } catch (err) { toast({ tone: "error", title: "Could not disconnect", description: err instanceof Error ? err.message : undefined }); } }}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Card className="mt-6 flex gap-3 p-4 text-sm">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-muted">Mailbox credentials are encrypted at rest and used read-only. Only the folder you choose is indexed, and disconnecting removes every indexed message.</p>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Connect a mailbox" description="Use an app password, not your account password.">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="flex gap-1.5" role="group" aria-label="Provider">
            {PRESETS.map((p) => (
              <button type="button" key={p.label} onClick={() => setForm((f) => ({ ...f, host: p.host }))} aria-pressed={form.host === p.host} className={`h-8 flex-1 cursor-pointer rounded-[8px] border text-xs font-medium transition-colors ${form.host === p.host ? "border-primary/50 bg-primary-soft text-primary-soft-fg" : "border-border text-muted hover:bg-surface-2"}`}>{p.label}</button>
            ))}
          </div>
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} placeholder="you@gmail.com" />
          <Input label="IMAP host" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} error={errors.host} placeholder="imap.example.com" />
          <Input label="App password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} hint="Only your INBOX is indexed." />
          {form.host === "imap.gmail.com" && (
            <p className="rounded-[8px] border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
              Gmail requires a 16-character App Password (2-Step Verification must be ON).{" "}
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
              >
                Generate here <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={connecting}>Connect</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
