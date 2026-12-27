"use client";

import Link from "next/link";
import { useState } from "react";
import { LogoutDialog } from "@/components/layout/logout-dialog";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data-store";
import { useTheme } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { BRAND } from "@/lib/brand";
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
  const { user, updateProfile } = useAuth();
  const { theme, toggle } = useTheme();
  const { conversations, documents } = useData();
  const toast = useToast();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const email = user?.email ?? "";

  const queries = conversations.reduce((a, c) => a + c.messages.filter((m) => m.role === "user").length, 0);
  const tokens = conversations.reduce((a, c) => a + c.messages.reduce((x, m) => x + (m.tokens ?? 0), 0), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Settings" description="Manage your profile, appearance and account." />

      <Section title="Profile" description="Your name and sign-in email.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); updateProfile({ name: name.trim() }); toast({ tone: "success", title: "Name updated", description: "Saved on this device." }); }}>
          <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Email" type="email" value={email} disabled readOnly hint="Your sign-in email cannot be changed yet." />
          <Button type="submit" disabled={!name.trim() || name === user?.name}>Save changes</Button>
        </form>
      </Section>

      <Section title="Password" description="Reset it by email.">
        <p className="mb-4 text-sm text-muted">We will email you a secure link to choose a new password.</p>
        <Link href="/forgot-password"><Button type="button" variant="secondary">Send reset link</Button></Link>
      </Section>

      <Section title="Appearance" description="Light is the default theme.">
        <div className="grid max-w-sm grid-cols-2 gap-3">
          {([["dark", Moon, "Dark"], ["light", Sun, "Light"]] as const).map(([t, Icon, label]) => {
            const isComingSoon = t === "dark";
            return (
              <button
                key={t}
                type="button"
                disabled={isComingSoon}
                onClick={() => !isComingSoon && theme !== t && toggle()}
                aria-pressed={theme === t}
                className={cn(
                  "relative flex items-center gap-2.5 rounded-[10px] border p-3 text-sm font-medium transition-colors",
                  isComingSoon
                    ? "cursor-not-allowed border-border bg-surface-2/60 text-muted opacity-75"
                    : theme === t
                      ? "cursor-pointer border-primary bg-primary-soft text-primary-soft-fg"
                      : "cursor-pointer border-border hover:bg-surface-2",
                )}
              >
                {isComingSoon && (
                  <span className="absolute -top-2 right-2 rounded-full border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                    Coming soon
                  </span>
                )}
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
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
        <div><h2 className="text-base font-bold text-danger">Danger zone</h2><p className="mt-1 text-sm text-muted">Account deletion is not self-serve yet. Email {BRAND.privacyEmail} and we will erase your data.</p></div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setConfirmLogout(true)}>Sign out</Button>
          <LogoutDialog open={confirmLogout} onClose={() => setConfirmLogout(false)} />
          <Button variant="danger" disabled title="Self-serve deletion is not available yet">Delete account</Button>
        </div>
      </Card>

    </div>
  );
}
