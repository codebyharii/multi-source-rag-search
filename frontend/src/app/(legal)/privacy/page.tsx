import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy Policy", description: `How ${BRAND.name} collects, uses and protects your data.` };

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy Policy"
      intro={`This policy explains what information ${BRAND.legalName} ("we", "us") collects when you use ${BRAND.name}, how we use it, and the choices you have.`}
      sections={[
        { id: "collect", title: "Information we collect", body: (<>
          <p>We collect only what we need to run the service:</p>
          <ul>
            <li><strong>Account data:</strong> your name, email address and a hashed password.</li>
            <li><strong>Content you provide:</strong> files you upload, and emails from mailboxes you connect, along with the text, embeddings and metadata we derive from them.</li>
            <li><strong>Mailbox credentials:</strong> the IMAP host, username and app password you supply, stored encrypted.</li>
            <li><strong>Usage data:</strong> questions you ask, answers generated, feedback you give, and basic logs (timestamps, request IDs, error details).</li>
            <li><strong>Device data:</strong> browser type and IP address, used for security and rate limiting.</li>
          </ul></>) },
        { id: "use", title: "How we use information", body: (<>
          <p>We use your information to provide and secure the service: to index your content, retrieve relevant passages, generate cited answers, authenticate you, prevent abuse, and fix bugs. We use aggregated, non-identifying statistics to improve retrieval quality.</p>
          <p><strong>We do not sell your personal data, and we do not use your documents or emails to train AI models.</strong></p></>) },
        { id: "ai", title: "AI processing and subprocessors", body: (<>
          <p>To answer a question, your question and relevant passages are sent to a third-party language model provider (Groq, Google Gemini or OpenRouter). Each provider handles that data under its own terms, and some free plans may use it to improve their services. Please do not upload sensitive information.</p>
          <p>Our infrastructure providers (hosting, database and storage) also process data as subprocessors. A current list is available on request at <a href={`mailto:${BRAND.privacyEmail}`}>{BRAND.privacyEmail}</a>.</p></>) },
        { id: "isolation", title: "Isolation and security", body: (<>
          <p>Your content is scoped to your account: every retrieval query is filtered by your user ID before any search runs. Data is encrypted in transit with TLS and at rest. Mailbox credentials receive additional encryption, are used read-only, and are never shown back to you or our staff.</p>
          <p>No system is perfectly secure. If a breach affecting your data occurs, we will notify you and the relevant authorities as required by law.</p></>) },
        { id: "retention", title: "Retention and deletion", body: (<>
          <p>We keep your content while your account is active. Deleting a document removes its chunks and vectors. Disconnecting a mailbox removes every message indexed from it. Deleting your account permanently erases your data from active systems, and from backups within 30 days.</p></>) },
        { id: "sharing", title: "Sharing", body: (<>
          <p>We share information only with subprocessors described above, when required by law, or to protect rights and safety. If we are involved in a merger or acquisition, we will tell you before your data becomes subject to a different policy.</p></>) },
        { id: "rights", title: "Your rights", body: (<>
          <p>Depending on where you live (including under GDPR, UK GDPR and CCPA/CPRA), you may have the right to access, correct, export or delete your data, to object to or restrict certain processing, and to withdraw consent at any time. Most of these can be done in <strong>Settings</strong>. For anything else, email <a href={`mailto:${BRAND.privacyEmail}`}>{BRAND.privacyEmail}</a>. You may also lodge a complaint with your local data protection authority.</p></>) },
        { id: "transfers", title: "International transfers", body: (<>
          <p>Your data may be processed in countries other than your own. Where required, we rely on appropriate safeguards such as Standard Contractual Clauses.</p></>) },
        { id: "children", title: "Children", body: (<><p>{BRAND.name} is not directed to children under 16, and we do not knowingly collect their data.</p></>) },
        { id: "changes", title: "Changes to this policy", body: (<><p>We will post updates on this page and, for material changes, notify you by email or in the app before they take effect.</p></>) },
        { id: "contact", title: "Contact us", body: (<><p>Questions about privacy? Email <a href={`mailto:${BRAND.privacyEmail}`}>{BRAND.privacyEmail}</a>.</p></>) },
      ]}
    />
  );
}
