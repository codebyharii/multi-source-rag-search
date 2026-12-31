import type { Metadata } from "next";
import { Bot, Cpu, FileText, FileUp, Filter, Mail, MessageSquare, PanelLeft, Plug } from "lucide-react";
import { ContentPage } from "@/components/site/content-page";

export const metadata: Metadata = { title: "Help", description: "Get your first cited answer and fix common problems." };

export default function Page() {
  return (
    <ContentPage
      eyebrow="Help center"
      title="Get your first answer in a few minutes"
      intro="Short guides for the things people do most, and fixes for the things that go wrong."
      heading="Getting started"
      numbered
      blocks={[
        { icon: FileUp, title: "Upload a file", text: "Open Documents and add a file up to 25 MB. Wait until its status shows ready." },
        { icon: Mail, title: "Connect email", text: "Open Sources, enter your IMAP server and an app password, then press sync. For Gmail, create the app password in your Google account." },
        { icon: MessageSquare, title: "Ask a question", text: "Open Chat and type. Numbers in the answer link to the source." },
        { icon: Filter, title: "Narrow the search", text: "Use the filters above the chat box to choose files or email, a date range or specific documents." },
        { icon: Cpu, title: "Use a local model", text: "Run Ollama, allow this site in OLLAMA_ORIGINS, then choose Connect local model in the chat bar." },
        { icon: Bot, title: "Try agentic search", text: "In Cloud AI mode, switch on Agentic above the chat box. It is slower and uses more model calls, but helps with questions that have several parts." },
        { icon: Plug, title: "Use it from Claude Desktop", text: "Add the MCP server from the mcp-server folder of the code. Its README has the settings to paste in." },
        { icon: FileText, title: "Choose documents", text: "Select 1 to 3 documents before you ask. Answers come only from the ones you chose." },
        { icon: MessageSquare, title: "Question limit", text: "This demo allows 5 questions per account in 24 hours. The number left is shown under the chat box." },
        { icon: PanelLeft, title: "Make room", text: "Press Cmd+B or Ctrl+B to shrink the menu. The button in the header hides chat history." },
      ]}
      qaTitle="Troubleshooting"
      qa={[
        { q: "It says there is not enough information", a: "Check that the file shows ready, select it in the documents filter, and use words that appear in it." },
        { q: "The first request is very slow", a: "The server may be waking up after a quiet period. Wait a minute and try again." },
        { q: "My email will not connect", a: "Use an app password, not your normal password, and check that IMAP is turned on for the mailbox." },
      ]}
      next={{ href: "/how-it-works", label: "How it works" }}
    />
  );
}
