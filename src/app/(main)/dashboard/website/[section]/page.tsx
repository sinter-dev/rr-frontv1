import { notFound } from "next/navigation";

import { HistoryView } from "../_components/history-view";
import { PagesView } from "../_components/pages-view";
import { SectionForm } from "../_components/section-form";

const TITLES: Record<string, [title: string, text: string]> = {
  brand: ["Brand", "The name and logo visitors see, and the icon on their phone."],
  menu: ["Menu", "The links at the top and bottom of every page."],
  pages: ["Pages", "The main photo, headings and short texts on each page."],
  contact: ["Contact & Footer", "How visitors reach you. Anything left empty is not shown."],
  sharing: ["Google & Sharing", "How the website looks on Google and when somebody sends the link."],
  history: ["History", "Everything you have published. Any version can be brought back."],
};

export default async function WebsiteSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!Object.hasOwn(TITLES, section)) notFound();
  const [title, text] = TITLES[section];
  return (
    <>
      <div>
        <h1 className="font-semibold text-2xl tracking-tight">{title}</h1>
        <p className="mt-1 text-muted-foreground">{text}</p>
      </div>
      {section === "history" ? (
        <HistoryView />
      ) : section === "pages" ? (
        <PagesView />
      ) : (
        <SectionForm section={section} />
      )}
    </>
  );
}
