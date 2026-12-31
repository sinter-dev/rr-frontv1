"use client";

import { useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { SectionForm } from "./section-form";
import { PAGE_SECTIONS, useWebsite } from "./website-store";

export function PagesView() {
  const sections = useWebsite((store) => store.schema?.sections);
  const errors = useWebsite((store) => store.errors);
  const [page, setPage] = useState(PAGE_SECTIONS[0]);
  return (
    <Tabs value={page} onValueChange={setPage} className="gap-6">
      <TabsList>
        {PAGE_SECTIONS.map((key) => (
          <TabsTrigger key={key} value={key} className="px-3">
            {sections?.find((item) => item.key === key)?.label.replace(/ page$/, "")}
            {Object.keys(errors[key] ?? {}).length > 0 && (
              <span className="size-2 rounded-full bg-destructive">
                <span className="sr-only">needs attention</span>
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {PAGE_SECTIONS.map((key) => (
        <TabsContent key={key} value={key} className="flex flex-col gap-6">
          <SectionForm section={key} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
