"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The browser's print dialog offers "Save as PDF"; print styles in globals.css tidy the page. */
export function PrintButton() {
  return (
    <Button variant="secondary" onClick={() => window.print()}>
      <Download className="h-4 w-4" /> Save as PDF
    </Button>
  );
}
