import Link from "next/link";
import { CodeXml, Github, Globe, Mail } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { CookieSettingsButton } from "./cookie-settings-button";
import { BRAND } from "@/lib/brand";

const COLUMNS = [
  { title: "Product", links: [
    { href: "/#features", label: "Features" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/use-cases", label: "Use cases" },
    { href: "/security", label: "Security" },
    { href: "/docs", label: "Developer docs" },
    { href: "/help", label: "Help center" },
  ] },
  { title: "Account", links: [
    { href: "/login", label: "Sign in" },
    { href: "/register", label: "Create account" },
    { href: "/forgot-password", label: "Reset password" },
  ] },
  { title: "Legal", links: [
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/cookies", label: "Cookie Policy" },
  ] },
];

const DEVELOPER = [
  { href: "https://www.bytevanta.in/", label: "Portfolio", icon: Globe },
  { href: "https://github.com/codebyharii", label: "GitHub", icon: Github },
  { href: "https://leetcode.com/u/codebyhari/", label: "LeetCode", icon: CodeXml },
  { href: "mailto:hariom.info07@gmail.com", label: "Email", icon: Mail },
];

export function SiteFooter() {
  const link = "text-sm text-muted transition-colors hover:text-foreground";
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-14">
        <div className="grid gap-10 md:grid-cols-[1.6fr_repeat(3,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{BRAND.tagline} Built for teams that need answers they can verify.</p>
            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-muted">Connect with the developer</p>
            <ul className="mt-2.5 flex gap-2.5">
              {DEVELOPER.map(({ href, label, icon: Icon }) => (
                <li key={label}>
                  <a href={href} aria-label={label} title={label} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                    className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-border text-muted transition-all hover:-translate-y-1 hover:border-primary hover:bg-primary hover:text-white hover:shadow-md">
                    <Icon className="h-[18px] w-[18px]" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h3 className="text-sm font-bold">{c.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {c.links.map((l) => <li key={l.href}><Link href={l.href} className={link}>{l.label}</Link></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {BRAND.legalName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/cookies" className="hover:text-foreground">Cookies</Link>
            <CookieSettingsButton className="cursor-pointer hover:text-foreground" />
          </div>
        </div>
      </div>
    </footer>
  );
}
