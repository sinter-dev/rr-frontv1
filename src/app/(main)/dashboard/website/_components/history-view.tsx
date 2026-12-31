"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import { format } from "date-fns";
import { Loader2, RotateCcw } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listVersions, restoreVersion, type WebsiteVersion } from "@/lib/api/website";

import { notify } from "./notify";
import { labelOf, messageOf, useWebsite } from "./website-store";

export function HistoryView() {
  const router = useRouter();
  const schema = useWebsite((store) => store.schema);
  const live = useWebsite((store) => store.state?.version);
  const accept = useWebsite((store) => store.accept);
  const [versions, setVersions] = useState<WebsiteVersion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<WebsiteVersion | null>(null);
  const [busy, setBusy] = useState(false);

  // Loaded again when something is published from this page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: live is the signal to reload
  useEffect(() => {
    let current = true;
    listVersions().then(
      (list) => current && setVersions(list),
      (problem) => current && setError(messageOf(problem, "Could not load the history.")),
    );
    return () => {
      current = false;
    };
  }, [live]);

  async function restore(version: WebsiteVersion) {
    setBusy(true);
    try {
      accept(await restoreVersion(version.id));
      setChosen(null);
      notify.success("That version is now your draft. Look it over, then publish.");
      router.push("/dashboard/website/pages");
    } catch (problem) {
      notify.error(messageOf(problem, "Could not bring that version back."));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p>{error}</p>;
  if (!versions) return <Loader2 className="mx-auto my-12 size-5 animate-spin text-muted-foreground" />;
  if (!versions.length) {
    return (
      <Card className="px-6 py-12 text-center text-muted-foreground">
        Nothing has been published yet. Your first published version will appear here.
      </Card>
    );
  }

  return (
    <>
      <Card className="gap-0 py-0">
        <ul>
          {versions.map((version) => (
            <li
              key={version.id}
              className="flex flex-wrap items-center justify-between gap-4 border-b p-4 last:border-0"
            >
              <div className="min-w-0 flex-1 basis-72">
                <p className="flex items-center gap-2 font-medium">
                  {format(new Date(version.published_at), "d MMM yyyy, HH:mm")}
                  {version.is_live && <Badge>Live now</Badge>}
                </p>
                <p className="text-muted-foreground text-sm">
                  {version.published_by ? `Published by ${version.published_by}` : "Published"}
                  {version.note && `: ${version.note}`}
                </p>
                <p className="mt-1 text-sm">
                  {version.changed
                    .slice(0, 4)
                    .map((path) => labelOf(schema, path))
                    .join("; ")}
                  {version.changed.length > 4 && ` and ${version.changed.length - 4} more`}
                </p>
              </div>
              {!version.is_live && (
                <Button variant="outline" onClick={() => setChosen(version)}>
                  <RotateCcw />
                  Bring back
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <AlertDialog open={!!chosen} onOpenChange={(open) => !open && setChosen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bring this version back?</AlertDialogTitle>
            <AlertDialogDescription>
              It replaces your current draft, including any unpublished changes. Visitors see nothing until you publish.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (chosen) void restore(chosen);
              }}
            >
              Bring back
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
