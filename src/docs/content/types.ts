export interface DocumentationSection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  code?: Array<{ language: string; content: string }>;
  images?: Array<{ src: string; alt: string; caption?: string }>;
  callout?: { kind: "note" | "warning"; title: string; content: string };
}

export interface DocumentationPage {
  id: string;
  title: string;
  category: string;
  summary: string;
  keywords: string[];
  artwork?: { src: string; alt: string; caption: string };
  sections: DocumentationSection[];
}
