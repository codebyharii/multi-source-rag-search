import type { Metadata } from "next";
import { Bot, KeyRound, Lock, Mail, ShieldCheck, Trash2 } from "lucide-react";
import { ContentPage } from "@/components/site/content-page";

export const metadata: Metadata = { title: "Security", description: "How accounts, files and mailboxes are protected, and what leaves our servers." };

export default function Page() {
  return (
    <ContentPage
      eyebrow="Security"
      title="What we protect, and what you should know"
      intro="Plain statements about how the app handles your data, including the limits."
      heading="How it is built"
      blocks={[
        { icon: ShieldCheck, title: "Your data is separated", text: "Searches are filtered by your account before results are ranked, so another user's files are never candidates." },
        { icon: KeyRound, title: "Short sessions", text: "Access tokens last 15 minutes. Refresh tokens are replaced on every use, and a password reset signs out all sessions." },
        { icon: Lock, title: "Passwords are hashed", text: "Account passwords are stored as bcrypt hashes. Mailbox app passwords are encrypted before they are saved." },
        { icon: Mail, title: "Email is read-only", text: "The app reads your inbox to index it. It does not send, edit or delete messages." },
        { icon: Trash2, title: "Disconnect removes the index", text: "Disconnecting a mailbox deletes the emails and search vectors that were indexed from it." },
        { icon: KeyRound, title: "Connected AI apps", text: "If you add the MCP server, the passages it returns go to that app and its model provider. It can only read, and you can remove it at any time." },
        { icon: Bot, title: "AI providers see excerpts", text: "To answer, your question and the matching passages go to a third-party model provider under its own terms." },
      ]}
      qaTitle="Straight answers"
      qa={[
        { q: "Should I upload confidential documents?", a: "Not with the cloud models. Some free provider plans may use submitted text to improve their services. Connect a local model for sensitive material." },
        { q: "Can I delete my account myself?", a: "Not yet. Write to the address in the footer and we will erase your data." },
        { q: "Is this certified (SOC 2, ISO 27001)?", a: "No. This is an early product and it has not been audited." },
      ]}
      next={{ href: "/privacy", label: "Read the Privacy Policy" }}
    />
  );
}
