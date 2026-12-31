"use client";

import { type KeyboardEvent, type MouseEvent, useState } from "react";

import { Crop, ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type FieldInfo, getImage, type ImageValue, type WebsiteImage } from "@/lib/api/website";
import { cn } from "@/lib/utils";

import { ImageDialog } from "./image-dialog";
import { notify } from "./notify";
import { messageOf, useValue, useWebsite } from "./website-store";

export function ImageField({ section, field }: { section: string; field: FieldInfo }) {
  const value = useValue<ImageValue | null>(section, field.key);
  const errors = useWebsite((store) => store.errors[section]?.[field.key]);
  const kind = useWebsite((store) => store.schema?.image_kinds[field.kind ?? ""]);
  const edit = useWebsite((store) => store.edit);
  const [open, setOpen] = useState(false);
  const [existing, setExisting] = useState<WebsiteImage | null>(null);
  const [opening, setOpening] = useState(false);
  if (!kind || !field.kind) return null;

  const id = `${section}-${field.key}`;
  const isPhoto = field.kind === "hero" || field.kind === "photo";
  const change = (part: Partial<ImageValue>) => value && edit(section, field.key, { ...value, ...part });

  async function cropAgain() {
    if (!value) return;
    setOpening(true);
    try {
      setExisting(await getImage(value.id));
      setOpen(true);
    } catch (error) {
      notify.error(messageOf(error, "Could not open the picture."));
    } finally {
      setOpening(false);
    }
  }

  function done(image: WebsiteImage, isNewPhoto: boolean) {
    // A re-crop is the same photo, so its description and credit still hold.
    const kept = value && !isNewPhoto ? value : { alt: "", credit: "", focus: { x: 50, y: 50 } };
    edit(section, field.key, {
      id: image.id,
      alt: kept.alt,
      credit: kept.credit,
      focus: { x: 50, y: 50 },
      files: image.files,
    });
  }

  return (
    <Field data-invalid={!!errors}>
      <FieldLabel asChild>
        <span>{field.label}</span>
      </FieldLabel>
      {field.help && <FieldDescription>{field.help}</FieldDescription>}

      {value ? (
        <Thumbnail kind={field.kind} fieldKey={field.key} value={value} onFocus={(focus) => change({ focus })} />
      ) : (
        <button
          type="button"
          onClick={() => {
            setExisting(null);
            setOpen(true);
          }}
          className="flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed p-4 text-center transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ImagePlus className="size-5 text-muted-foreground" />
          <span className="font-medium text-sm">Choose a picture</span>
          <span className="text-muted-foreground text-sm">
            {isPhoto ? "The photo on the website now stays until you do." : kind.help}
          </span>
        </button>
      )}

      {value && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void cropAgain()} disabled={opening}>
            {opening ? <Loader2 className="animate-spin" /> : <Crop />}
            Crop again
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setExisting(null);
              setOpen(true);
            }}
          >
            <RefreshCw />
            Change
          </Button>
          <Button variant="ghost" size="sm" onClick={() => edit(section, field.key, null)}>
            <Trash2 />
            {isPhoto ? "Use the original photo" : "Remove"}
          </Button>
        </div>
      )}

      {value && isPhoto && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-alt`} className="text-sm">
              What does the photo show?
            </label>
            <Input
              id={`${id}-alt`}
              value={value.alt}
              maxLength={200}
              aria-invalid={!!errors}
              onChange={(event) => change({ alt: event.target.value })}
              placeholder="Two women weaving baskets"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-credit`} className="text-sm">
              Photographer (optional)
            </label>
            <Input
              id={`${id}-credit`}
              value={value.credit}
              maxLength={160}
              onChange={(event) => change({ credit: event.target.value })}
            />
          </div>
        </div>
      )}
      {errors && <FieldError errors={errors.map((message) => ({ message }))} />}

      {open && (
        <ImageDialog
          title={field.label}
          kindKey={field.kind}
          kind={kind}
          existing={existing}
          onClose={() => setOpen(false)}
          onDone={done}
        />
      )}
    </Field>
  );
}

function Thumbnail({
  kind,
  fieldKey,
  value,
  onFocus,
}: {
  kind: string;
  fieldKey: string;
  value: ImageValue;
  onFocus: (focus: ImageValue["focus"]) => void;
}) {
  const { files, focus } = value;

  if (kind === "hero") {
    const move = (x: number, y: number) =>
      onFocus({ x: Math.round(Math.min(100, Math.max(0, x))), y: Math.round(Math.min(100, Math.max(0, y))) });
    const click = (event: MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) return; // pressed with the keyboard
      const box = event.currentTarget.getBoundingClientRect();
      move(((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
    };
    const press = (event: KeyboardEvent) => {
      const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
      if (!step) return;
      event.preventDefault();
      move(focus.x + step[0], focus.y + step[1]);
    };
    return (
      <>
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={click}
            onKeyDown={press}
            aria-label={`Most important point: ${focus.x}% across, ${focus.y}% down. Use the arrow keys to move it.`}
            className="relative min-w-0 flex-1 cursor-crosshair overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
          >
            {/* biome-ignore lint/performance/noImgElement: a small preview straight from the API */}
            <img src={files.wide_small.url} alt={value.alt} className="aspect-video w-full object-cover" />
            <span
              className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-white bg-black/25 shadow-[0_0_0_1.5px_rgb(0_0_0/0.6)]"
              style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
            />
          </button>
          {/* biome-ignore lint/performance/noImgElement: a small preview straight from the API */}
          <img src={files.phone_small.url} alt="" className="aspect-[2/3] w-[21%] shrink-0 rounded-lg object-cover" />
        </div>
        <FieldDescription>
          Click the most important point, such as a face. It stays in view on very wide or narrow screens.
        </FieldDescription>
      </>
    );
  }
  if (kind === "icon") {
    return (
      <div className="flex items-end gap-4">
        {(
          [
            ["apple_180", "rounded-[22%]", "iPhone"],
            ["maskable_512", "rounded-full", "Android"],
          ] as const
        ).map(([name, shape, label]) => (
          <figure key={name} className="text-center">
            {/* biome-ignore lint/performance/noImgElement: a small preview straight from the API */}
            <img src={files[name].url} alt="" className={cn("size-18 border", shape)} />
            <figcaption className="mt-1.5 text-muted-foreground text-xs">{label}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  if (kind === "logo") {
    return (
      <div
        className={cn(
          "flex h-28 items-center justify-center rounded-lg border p-6",
          fieldKey.endsWith("on_dark") ? "bg-[#0e1d1b]" : "bg-white",
        )}
      >
        {/* biome-ignore lint/performance/noImgElement: a small preview straight from the API */}
        <img src={files.main.url} alt="" className="max-h-full max-w-full object-contain" />
      </div>
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: a small preview straight from the API
    <img
      src={files[kind === "photo" ? "main_small" : "main"].url}
      alt={value.alt}
      className="w-full max-w-md rounded-lg"
    />
  );
}
