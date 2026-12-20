"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data-store";
import { useTheme } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/cn";

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="grid gap-6 p-6 md:grid-cols-[1fr_2fr]">
      <div><h2 className="text-base font-bold">{title}</h2><p className="mt-1 text-sm text-muted">{description}</p></div>
      <div>{children}</div>
    </Card>
  );
}

export default function SettingsPage() {
  const { user, updateProfile, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { conversations, documents } = useData();
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwErr, setPwErr] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const queries = conversations.reduce((a, c) => a + c.messages.filter((m) => m.role === "user").length, 0);
  const tokens = conversations.reduce((a, c) => a + c.messages.reduce((x, m) => x + (m.tokens ?? 0), 0), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Settings" description="Manage your profile, appearance and account." />

      <Section title="Profile" description="Your name and sign-in email.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); updateProfile({ name: name.trim(), email }); toast({ tone: "success", title: "Profile updated" }); }}>
          <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" disabled={!name.trim() || (name === user?.name && email === user?.email)}>Save changes</Button>
        </form>
      </Section>

      <Section title="Password" description="Use at least 8 characters.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (pw.next.length < 8) return setPwErr("New password must be at least 8 characters."); setPwErr(""); setPw({ current: "", next: "" }); toast({ tone: "success", title: "Password updated" }); }}>
          <Input label="Current password" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <Input label="New password" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} error={pwErr} />
          <Button type="submit" variant="secondary" disabled={!pw.current || !pw.next}>Update password</Button>
        </form>
      </Section>

      <Section title="Appearance" description="Dark is the default theme.">
        <div className="grid max-w-sm grid-cols-2 gap-3">
          {([["dark", Moon, "Dark"], ["light", Sun, "Light"]] as const).map(([t, Icon, label]) => (
            <button key={t} onClick={() => theme !== t && toggle()} aria-pressed={theme === t} className={cn("flex cursor-pointer items-center gap-2.5 rounded-[10px] border p-3 text-sm font-medium transition-colors", theme === t ? "border-primary bg-primary-soft text-primary-soft-fg" : "border-border hover:bg-surface-2")}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Usage" description="Activity on your account this month.">
        <div className="space-y-4">
          <div><div className="mb-1.5 flex justify-between text-sm"><span>Queries</span><span className="font-mono text-muted">{queries} / 500</span></div><Progress value={(queries / 500) * 100} /></div>
          <div><div className="mb-1.5 flex justify-between text-sm"><span>Generated tokens</span><span className="font-mono text-muted">{tokens.toLocaleString()} / 100,000</span></div><Progress value={(tokens / 100000) * 100} /></div>
          <div><div className="mb-1.5 flex justify-between text-sm"><span>Documents</span><span className="font-mono text-muted">{documents.filter((d) => d.sourceType === "file").length} / 100</span></div><Progress value={documents.length} /></div>
        </div>
      </Section>

      <Card className="grid gap-6 border-danger/30 p-6 md:grid-cols-[1fr_2fr]">
        <div><h2 className="text-base font-bold text-danger">Danger zone</h2><p className="mt-1 text-sm text-muted">Irreversible actions.</p></div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => { logout(); router.push("/login"); }}>Sign out</Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete account</Button>
        </div>
      </Card>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete your account?" description="All documents, conversations, connected mailboxes and vectors are permanently deleted.">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => { localStorage.removeItem("rag-data-v1"); logout(); router.push("/register"); }}>Delete everything</Button>
        </div>
      </Modal>
    </div>
  );
}
