import type { Metadata } from "next";
import { FileUp, GitMerge, Layers, Quote, Scissors, Sparkles } from "lucide-react";
import { ContentPage } from "@/components/site/content-page";

export const metadata: Metadata = { title: "How it works", description: "What happens between your upload and a cited answer." };

export default function Page() {
  return (
    <ContentPage
      eyebrow="How it works"
      title="From your file to an answer you can check"
      intro="No magic and no black box. Here is each step your document goes through, and why it is there."
      heading="Six steps"
      numbered
      blocks={[
        { icon: FileUp, title: "You add a source", text: "Upload a PDF, Word, text, CSV or Excel file, or connect an inbox over IMAP with an app password." },
        { icon: Scissors, title: "Text is split", text: "Long documents are cut into overlapping pieces of about 2,000 characters, so a sentence on a boundary is not lost." },
        { icon: Layers, title: "Each piece is indexed", text: "Every piece is stored twice: as words for exact matching, and as a vector that captures its meaning." },
        { icon: GitMerge, title: "Two searches, one list", text: "Your question runs as a keyword search and a meaning search. The two rankings are combined, so invoice numbers and vague questions both work." },
        { icon: Sparkles, title: "A model writes", text: "The best passages, plus the opening of each matched document, go to a language model. If one provider is down, the next is tried." },
        { icon: Quote, title: "You verify", text: "The answer arrives word by word with numbered citations. Open one to see the file, page and passage behind it." },
      ]}
      qaTitle="Good to know"
      qa={[
        { q: "What if the answer is not in my files?", a: "The assistant is instructed to say so instead of filling the gap from general knowledge." },
        { q: "Can I limit a question to one file?", a: "Yes. Pick documents in the filter above the chat box, or attach a file to your question, and only those are searched." },
        { q: "Are scanned PDFs supported?", a: "Not yet. The text has to be selectable. A photo or scan of a page has no text to index." },
      ]}
      next={{ href: "/use-cases", label: "See use cases" }}
    />
  );
}
