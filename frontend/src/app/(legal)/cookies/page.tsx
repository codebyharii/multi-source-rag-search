import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { CookieSettingsButton } from "@/components/site/cookie-settings-button";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Cookie Policy", description: `How ${BRAND.name} uses cookies and local storage.` };

const row = "border-b border-border py-3 pr-4 align-top text-sm";

export default function CookiesPage() {
  return (
    <LegalPage
      current="/cookies"
      title="Cookie Policy"
      intro={`This policy explains how ${BRAND.name} uses cookies and similar technologies such as local storage, and how you can control them.`}
      sections={[
        { id: "what", title: "What are cookies?", body: (<><p>Cookies and local storage are small pieces of data stored in your browser. They let a site remember you between pages and visits.</p></>) },
        { id: "use", title: "What we use", body: (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead><tr className="text-xs uppercase tracking-wide text-muted"><th className="border-b border-border pb-2 pr-4 font-semibold">Name</th><th className="border-b border-border pb-2 pr-4 font-semibold">Purpose</th><th className="border-b border-border pb-2 pr-4 font-semibold">Type</th><th className="border-b border-border pb-2 font-semibold">Duration</th></tr></thead>
              <tbody className="text-muted">
                <tr><td className={`${row} font-mono text-foreground`}>rag-user</td><td className={row}>Keeps you signed in</td><td className={row}>Essential</td><td className={row}>Until sign-out</td></tr>
                <tr><td className={`${row} font-mono text-foreground`}>rag-theme</td><td className={row}>Remembers light or dark theme</td><td className={row}>Essential</td><td className={row}>Persistent</td></tr>
                <tr><td className={`${row} font-mono text-foreground`}>rag-consent-v1</td><td className={row}>Stores your cookie choices</td><td className={row}>Essential</td><td className={row}>12 months</td></tr>
                <tr><td className={`${row} font-mono text-foreground`}>analytics</td><td className={row}>Anonymous usage statistics</td><td className={row}>Optional, off by default</td><td className={row}>Up to 12 months</td></tr>
              </tbody>
            </table>
          </div>) },
        { id: "essential", title: "Essential vs optional", body: (<><p><strong>Essential</strong> items are required for the service to work and do not need consent. <strong>Optional</strong> analytics are only set if you accept them, and we do not use advertising or cross-site tracking cookies.</p></>) },
        { id: "manage", title: "Managing your choices", body: (<>
          <p>You can change your choice at any time:</p>
          <p className="mt-3"><CookieSettingsButton className="cursor-pointer rounded-[8px] border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-2" /></p>
          <p>You can also block or delete cookies in your browser settings, though parts of the service may stop working.</p></>) },
        { id: "contact", title: "Contact", body: (<><p>Questions about this policy? Email <a href={`mailto:${BRAND.privacyEmail}`}>{BRAND.privacyEmail}</a>.</p></>) },
      ]}
    />
  );
}
