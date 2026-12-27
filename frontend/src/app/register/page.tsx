"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, User } from "lucide-react";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

function strength(pw: string): number {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export default function RegisterPage() {
  const { user, register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [agree, setAgree] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const s = strength(form.password);

  useEffect(() => {
    if (user) router.replace("/chat");
  }, [user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address.";
    if (form.password.length < 8) errs.password = "Use at least 8 characters.";
    if (form.confirm !== form.password) errs.confirm = "Passwords do not match.";
    if (!agree) errs.agree = "Please accept the Terms and Privacy Policy to continue.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await register(form.name.trim(), form.email, form.password);
      router.replace("/chat");
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Something went wrong." });
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start searching your own knowledge in minutes." legal={false} footer={<>Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <div role="alert" className="rounded-[8px] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{errors.form}</div>}
        <Input label="Full name" autoComplete="name" value={form.name} onChange={set("name")} error={errors.name} icon={<User className="h-4 w-4" />} />
        <Input label="Email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={set("email")} error={errors.email} icon={<Mail className="h-4 w-4" />} />
        <div>
          <Input label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} icon={<Lock className="h-4 w-4" />} />
          {form.password && (
            <div className="mt-2 flex items-center gap-1.5" aria-label={`Password strength ${s} of 4`}>
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={cn("h-1 flex-1 rounded-full", i <= s ? (s <= 1 ? "bg-danger" : s <= 2 ? "bg-warning" : "bg-success") : "bg-surface-2")} />
              ))}
              <span className="ml-1 w-12 text-right text-[11px] text-muted">{["", "Weak", "Fair", "Good", "Strong"][s]}</span>
            </div>
          )}
        </div>
        <Input label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} icon={<Lock className="h-4 w-4" />} />
        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-[var(--primary)]" />
            <span>I agree to the <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link> and <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.</span>
          </label>
          {errors.agree && <p role="alert" className="mt-1.5 text-xs text-danger">{errors.agree}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
