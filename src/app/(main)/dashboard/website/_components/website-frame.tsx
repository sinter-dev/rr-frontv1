"use client";

// Around every Website Settings page: loads the settings once, and keeps
// Save, Preview and Publish in reach at the bottom.

import { type ReactNode, useEffect, useState } from "react";

import { ExternalLink, Loader2, RotateCw, Save, Undo2, Upload } from "lucide-react";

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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { discardWebsite, getPreviewLink, publishWebsite } from "@/lib/api/website";

import { notify } from "./notify";
import { labelOf, messageOf, useWebsite } from "./website-store";

export function WebsiteFrame({ children }: { children: ReactNode }) {
  const { schema, state, loadError, load } = useWebsite();
  const unsaved = useWebsite((store) => Object.keys(store.edits).length > 0);

  useEffect(() => {
    void load();
  }, [load]);

  // Closing the tab with unsaved edits asks first.
  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  if (!schema || !state) {
    return loadError ? (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <p>{loadError}</p>
        <Button variant="outline" onClick={() => void load()}>
          <RotateCw />
          Try again
        </Button>
      </div>
    ) : (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" />
        Loading website settings...
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {children}
      <ActionBar />
    </div>
  );
}

function ActionBar() {
  const { schema, state, saving, save, accept } = useWebsite();
  const unsaved = useWebsite((store) =>
    Object.values(store.edits).reduce((sum, fields) => sum + Object.keys(fields).length, 0),
  );
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [note, setNote] = useState("");
  const changed = state?.changed ?? [];

  async function handleSave() {
    if (await save()) notify.success("Draft saved.");
  }

  async function handlePreview() {
    // Opened before waiting, or the browser would block it as a pop-up.
    const tab = window.open("about:blank", "_blank");
    try {
      if (!(await save())) throw null;
      const { url } = await getPreviewLink();
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        notify.error("Your browser blocked the preview tab. Allow pop-ups for this site and try again.");
      }
    } catch (error) {
      tab?.close();
      if (error) notify.error(messageOf(error, "Could not open the preview."));
    }
  }

  // Saved first, so what the dialog lists is what goes live.
  async function openPublish() {
    if (!(await save())) return;
    if (useWebsite.getState().state?.has_changes) setPublishing(true);
    else notify.info("There is nothing new to publish.");
  }

  async function run(action: () => ReturnType<typeof discardWebsite>, close: () => void) {
    setBusy(true);
    try {
      const result = await action();
      accept(result);
      notify.success(result.message);
      setNote("");
      close();
    } catch (error) {
      notify.error(messageOf(error, "Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background p-3 shadow-lg">
      <p className="px-1 text-sm" aria-live="polite">
        {unsaved > 0
          ? `${unsaved} unsaved ${unsaved === 1 ? "change" : "changes"}`
          : changed.length > 0
            ? `Draft saved. ${changed.length} ${changed.length === 1 ? "change is" : "changes are"} not published yet.`
            : state?.version
              ? "Everything is published."
              : "No changes yet."}
      </p>
      <div className="flex w-full flex-wrap gap-2 *:max-sm:flex-1 *:max-sm:basis-[40%] sm:w-auto">
        {(unsaved > 0 || changed.length > 0) && (
          <Button variant="ghost" onClick={() => setDiscarding(true)} disabled={saving}>
            <Undo2 />
            Discard
          </Button>
        )}
        <Button variant="outline" onClick={() => void handlePreview()} disabled={saving}>
          <ExternalLink />
          Preview
        </Button>
        <Button variant="outline" onClick={() => void handleSave()} disabled={saving || unsaved === 0}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />}
          Save draft
        </Button>
        <Button onClick={() => void openPublish()} disabled={saving || (unsaved === 0 && changed.length === 0)}>
          <Upload />
          Publish
        </Button>
      </div>

      <Dialog open={publishing} onOpenChange={setPublishing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish to the website?</DialogTitle>
            <DialogDescription>
              Visitors will see these changes. You can go back to an older version later.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-52 list-disc space-y-1 overflow-y-auto pl-5">
            {changed.map((path) => (
              <li key={path}>{labelOf(schema, path)}</li>
            ))}
          </ul>
          <Field>
            <FieldLabel htmlFor="publish-note">Note for your team (optional)</FieldLabel>
            <Input
              id="publish-note"
              value={note}
              maxLength={140}
              onChange={(event) => setNote(event.target.value)}
              placeholder="New name and logo"
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishing(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                void run(
                  () => publishWebsite(note),
                  () => setPublishing(false),
                )
              }
            >
              {busy && <Loader2 className="animate-spin" />}
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={discarding} onOpenChange={setDiscarding}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard all changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Every page of Website Settings goes back to what is live now, including changes saved by other admins.
              This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                void run(discardWebsite, () => setDiscarding(false));
              }}
            >
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
