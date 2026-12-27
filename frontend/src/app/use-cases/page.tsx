import type { Metadata } from "next";
import { Briefcase, GraduationCap, Headset, Receipt, Scale, Users } from "lucide-react";
import { ContentPage } from "@/components/site/content-page";

export const metadata: Metadata = { title: "Use cases", description: "Ways people can put cited search to work." };

export default function Page() {
  return (
    <ContentPage
      eyebrow="Use cases"
      title="Stop opening ten files to find one line"
      intro="Anywhere the answer is already written down, but you cannot remember where. These are examples of what you can ask."
      heading="Who it helps"
      blocks={[
        { icon: GraduationCap, title: "Students and researchers", text: "Add your papers and ask: which dataset did they use, and what is left for future work?" },
        { icon: Briefcase, title: "Job seekers", text: "Add a job description and your resume and ask: which required skills does my resume not mention?" },
        { icon: Receipt, title: "Finance", text: "Add invoices and connect your inbox, then ask: which invoice has a payment reminder?" },
        { icon: Headset, title: "Support teams", text: "Add policy documents and ask: what is the refund window, and where is it written?" },
        { icon: Users, title: "HR and admin", text: "Add handbooks and sheets and ask: how many leave days does a new joiner get?" },
        { icon: Scale, title: "Contracts", text: "Add agreements and ask: what is the notice period? Then open the citation and read the clause yourself." },
      ]}
      qaTitle="Asking better questions"
      qa={[
        { q: "Name the thing you want", a: "\"What is the notice period in the vendor agreement?\" works better than \"tell me about the contract\"." },
        { q: "Ask one thing at a time", a: "Separate questions pull separate passages, so each answer has better evidence." },
        { q: "Check anything that matters", a: "The assistant can be wrong. For money, legal or health decisions, open the cited page before you act." },
      ]}
      next={{ href: "/security", label: "How your data is handled" }}
    />
  );
}
