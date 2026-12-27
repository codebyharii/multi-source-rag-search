import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { HeaderCta } from "@/components/site/auth-cta";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { NavLink } from "@/components/site/nav-link";

const LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/use-cases", label: "Use cases" },
  { href: "/security", label: "Security" },
  { href: "/docs", label: "Docs" },
  { href: "/help", label: "Help" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="Home"><Logo /></Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <NavLink key={l.href} href={l.href} label={l.label} />
          ))}
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <HeaderCta />
        </div>
      </div>
    </header>
  );
}
