"use client";

// Choose a picture, turn it, and crop it. The crop is sent as numbers and
// the server cuts the full-quality original, so nothing here lowers quality.

import { type DragEvent, useEffect, useRef, useState } from "react";

import { ImagePlus, Loader2, RotateCcw, RotateCw } from "lucide-react";
import { centerCrop, makeAspectCrop, type PercentCrop, ReactCrop } from "react-image-crop";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type CropBox,
  type CropInfo,
  type ImageKind,
  recropImage,
  uploadImage,
  type WebsiteImage,
} from "@/lib/api/website";
import { cn } from "@/lib/utils";

import { notify } from "./notify";
import { messageOf, useWebsite } from "./website-store";

import "react-image-crop/dist/ReactCrop.css";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const DISPLAY = 1600; // the working copy on screen; the original is untouched
const BACKGROUNDS = ["#FFFFFF", "#0E1D1B", "#0B6B63"];

interface Source {
  picture: HTMLImageElement;
  file: File | null; // null = cropping an earlier upload again
}

function readPicture(address: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error("unreadable"));
    picture.src = address;
  });
}

const sizeOf = (picture: HTMLImageElement, rotate: number) =>
  rotate % 180 ? [picture.naturalHeight, picture.naturalWidth] : [picture.naturalWidth, picture.naturalHeight];

/** The widest crop this picture allows, in its own pixels. */
const widest = (crop: CropInfo, [width, height]: number[]) =>
  crop.ratio ? Math.min(width, Math.floor(height * crop.ratio)) : width;

/** As large as fits, in the middle. */
function startCrop(crop: CropInfo, [width, height]: number[]): PercentCrop {
  if (!crop.ratio) return { unit: "%", x: 0, y: 0, width: 100, height: 100 };
  const share = (widest(crop, [width, height]) / width) * 100;
  return centerCrop(makeAspectCrop({ unit: "%", width: share }, crop.ratio, width, height), width, height);
}

const startCrops = (kind: ImageKind, size: number[]) =>
  Object.fromEntries(kind.crops.map((crop) => [crop.key, startCrop(crop, size)]));

const toPixels = (crop: PercentCrop, [width, height]: number[]): CropBox => ({
  x: Math.round((crop.x / 100) * width),
  y: Math.round((crop.y / 100) * height),
  width: Math.round((crop.width / 100) * width),
  height: Math.round((crop.height / 100) * height),
});

const toPercent = (box: CropBox, [width, height]: number[]): PercentCrop => ({
  unit: "%",
  x: (box.x / width) * 100,
  y: (box.y / height) * 100,
  width: (box.width / width) * 100,
  height: (box.height / height) * 100,
});

export function ImageDialog({
  title,
  kindKey,
  kind,
  existing,
  onClose,
  onDone,
}: {
  title: string;
  kindKey: string;
  kind: ImageKind;
  existing: WebsiteImage | null;
  onClose: () => void;
  onDone: (image: WebsiteImage, isNewPhoto: boolean) => void;
}) {
  const maxBytes = useWebsite((store) => store.schema?.max_upload_bytes ?? 0);
  const [source, setSource] = useState<Source | null>(null);
  const [rotate, setRotate] = useState(existing?.rotate ?? 0);
  const [background, setBackground] = useState(existing?.background ? existing.background : BACKGROUNDS[0]);
  const [crops, setCrops] = useState<Record<string, PercentCrop>>({});
  const [active, setActive] = useState(kind.crops[0].key);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A canvas in state, not a ref: the preview redraws when it is ready.
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [drawn, setDrawn] = useState(0);

  const size = source ? sizeOf(source.picture, rotate) : [0, 0];
  const info = kind.crops.find((crop) => crop.key === active) ?? kind.crops[0];
  const crop = crops[active];

  // Cropping an earlier upload again: open the original with its crop.
  useEffect(() => {
    if (!existing) return;
    let current = true;
    readPicture(existing.original.url).then(
      (picture) => {
        if (!current) return;
        const natural = sizeOf(picture, existing.rotate);
        setCrops(
          Object.fromEntries(Object.entries(existing.crops).map(([key, box]) => [key, toPercent(box, natural)])),
        );
        setSource({ picture, file: null });
      },
      () => current && setProblem("Could not load the picture. Check your connection and try again."),
    );
    return () => {
      current = false;
    };
  }, [existing]);

  // Draw the picture, turned, at screen size.
  useEffect(() => {
    if (!source || !canvas) return;
    const [width, height] = sizeOf(source.picture, rotate);
    const scale = Math.min(1, DISPLAY / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const pen = canvas.getContext("2d");
    if (!pen) return;
    const w = source.picture.naturalWidth * scale;
    const h = source.picture.naturalHeight * scale;
    pen.translate(canvas.width / 2, canvas.height / 2);
    pen.rotate((rotate * Math.PI) / 180);
    pen.drawImage(source.picture, -w / 2, -h / 2, w, h);
    setDrawn((count) => count + 1);
  }, [source, rotate, canvas]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    if (!TYPES.includes(file.type)) return setProblem("Choose a JPG, PNG or WebP picture.");
    if (file.size > maxBytes) {
      return setProblem(`Choose a picture of ${Math.round(maxBytes / 1024 / 1024)} MB or smaller.`);
    }
    const address = URL.createObjectURL(file);
    try {
      const picture = await readPicture(address);
      const natural = sizeOf(picture, 0);
      const small = kind.crops.find((item) => widest(item, natural) < item.min_width);
      if (small) {
        return setProblem(
          `This picture is ${natural[0]} by ${natural[1]} pixels, too small to look sharp. ` +
            `${small.label}: it needs at least ${small.min_width}` +
            `${small.ratio ? ` by ${Math.ceil(small.min_width / small.ratio)}` : " across"}.`,
        );
      }
      setRotate(0);
      setCrops(startCrops(kind, natural));
      setSource({ picture, file });
    } catch {
      setProblem("This file can't be opened as a picture. Try another one.");
    } finally {
      URL.revokeObjectURL(address);
    }
  }

  function turn(by: number) {
    if (!source) return;
    const next = (rotate + by + 360) % 360;
    setRotate(next);
    setCrops(startCrops(kind, sizeOf(source.picture, next)));
  }

  const tooSmall = kind.crops.filter(
    (item) => source && crops[item.key] && toPixels(crops[item.key], size).width < item.min_width,
  );

  async function finish() {
    if (!source) return;
    setBusy(true);
    const choice = {
      crops: Object.fromEntries(kind.crops.map((item) => [item.key, toPixels(crops[item.key], size)])),
      rotate,
      background: kindKey === "icon" ? background : "",
    };
    try {
      const image = source.file
        ? await uploadImage(source.file, kindKey, choice)
        : await recropImage((existing as WebsiteImage).id, choice);
      onDone(image, !!source.file);
      onClose();
      notify.success("Picture ready.", "Save the draft to keep it.");
    } catch (error) {
      notify.error(messageOf(error, "Could not upload the picture. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        className={cn("max-h-[94dvh] overflow-y-auto", source ? "sm:max-w-4xl" : "sm:max-w-lg")}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {source
              ? kind.crops.length > 1
                ? "Drag the frame to choose what is shown. Computers and phones each have their own crop."
                : "Drag the frame to choose what is shown. Drag a corner to make it larger or smaller."
              : kind.help || "Choose a picture from this device."}
          </DialogDescription>
        </DialogHeader>

        {!source && existing && !problem && (
          <div className="flex justify-center py-16">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {!source && !existing && <Picker onChoose={(file) => void choose(file)} />}

        {source && crop && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_200px]">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {kind.crops.length > 1 ? (
                  <Tabs value={active} onValueChange={setActive}>
                    <TabsList>
                      {kind.crops.map((item) => (
                        <TabsTrigger key={item.key} value={item.key} className="px-3">
                          {item.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                ) : (
                  <span />
                )}
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => turn(-90)}
                    disabled={busy}
                    aria-label="Turn left"
                  >
                    <RotateCcw />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => turn(90)}
                    disabled={busy}
                    aria-label="Turn right"
                  >
                    <RotateCw />
                  </Button>
                </div>
              </div>
              <div className="flex justify-center overflow-hidden rounded-lg bg-[repeating-conic-gradient(#d4d4d4_0_25%,#f5f5f5_0_50%)] bg-size-[20px_20px]">
                <ReactCrop
                  crop={crop}
                  aspect={info.ratio ?? undefined}
                  keepSelection
                  ruleOfThirds
                  disabled={busy}
                  onChange={(_pixels, percent) => setCrops((now) => ({ ...now, [active]: percent }))}
                >
                  <canvas
                    ref={setCanvas}
                    aria-label="The picture being cropped"
                    className="block max-h-[52dvh] max-w-full touch-none"
                  />
                </ReactCrop>
              </div>
            </div>
            <Result
              {...{ kindKey, info, crop, canvas, drawn, background }}
              small={tooSmall.some((item) => item.key === active)}
              pixels={toPixels(crop, size)}
              onBackground={setBackground}
            />
          </div>
        )}

        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}

        {source && (
          <DialogFooter className="items-center">
            {tooSmall.length > 0 && (
              <p role="alert" className="mr-auto text-destructive">
                {tooSmall.map((item) => item.label).join(" and ")}: make the frame larger, or the picture will look
                blurred.
              </p>
            )}
            {source.file && (
              <Button variant="outline" onClick={() => setSource(null)} disabled={busy}>
                Choose another
              </Button>
            )}
            <Button onClick={() => void finish()} disabled={busy || tooSmall.length > 0}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? "Uploading..." : "Use this picture"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Picker({ onChoose }: { onChoose: (file: File | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drag = (event: DragEvent, inside: boolean) => {
    event.preventDefault();
    setOver(inside);
  };
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(event) => drag(event, true)}
        onDragLeave={(event) => drag(event, false)}
        onDrop={(event) => {
          drag(event, false);
          onChoose(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex min-h-56 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
          over && "border-primary bg-muted",
        )}
      >
        <ImagePlus className="size-7 text-muted-foreground" />
        <span className="font-medium text-base">Choose a picture</span>
        <span className="text-muted-foreground">or drop it here. JPG, PNG or WebP, up to 15 MB.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept={TYPES.join(",")}
        aria-label="Choose a picture"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          onChoose(event.target.files?.[0]);
          event.target.value = ""; // so the same file can be chosen again
        }}
      />
    </>
  );
}

/** What the crop will look like, and whether it is sharp enough. */
function Result({
  kindKey,
  info,
  crop,
  canvas,
  drawn,
  background,
  small,
  pixels,
  onBackground,
}: {
  kindKey: string;
  info: CropInfo;
  crop: PercentCrop;
  canvas: HTMLCanvasElement | null;
  drawn: number;
  background: string;
  small: boolean;
  pixels: CropBox;
  onBackground: (colour: string) => void;
}) {
  const isIcon = kindKey === "icon";
  const looks = isIcon
    ? [
        { label: "iPhone", shape: "rounded-[22%] size-20", share: 1 },
        { label: "Android", shape: "rounded-full size-20", share: 0.8 },
      ]
    : [{ label: info.label, shape: cn("rounded-lg w-full", info.key === "phone" && "max-w-32"), share: 1 }];
  return (
    <div className="flex flex-col gap-4">
      <div className={cn("flex gap-4", isIcon ? "flex-row" : "flex-col")}>
        {looks.map((look) => (
          <figure key={look.label}>
            <Cut
              {...{ crop, canvas, drawn }}
              share={look.share}
              background={isIcon ? background : undefined}
              className={cn("border", look.shape)}
            />
            <figcaption className="mt-1.5 text-muted-foreground text-xs">{look.label}</figcaption>
          </figure>
        ))}
      </div>
      <p className={cn("text-sm tabular-nums", small ? "text-destructive" : "text-muted-foreground")}>
        {pixels.width} by {pixels.height} pixels.
        <br />
        {small ? `Needs at least ${info.min_width} across.` : "Sharp enough."}
      </p>
      {isIcon && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm">Background, if the icon is see-through</legend>
          <div className="flex items-center gap-2">
            {BACKGROUNDS.map((colour) => (
              <button
                key={colour}
                type="button"
                aria-label={`Background ${colour}`}
                aria-pressed={background.toUpperCase() === colour}
                onClick={() => onBackground(colour)}
                className="size-8 rounded-full border aria-pressed:outline-2 aria-pressed:outline-ring aria-pressed:outline-offset-2"
                style={{ background: colour }}
              />
            ))}
            <input
              type="color"
              aria-label="Another background colour"
              value={background}
              onChange={(event) => onBackground(event.target.value)}
              className="size-8 cursor-pointer rounded border bg-transparent"
            />
          </div>
        </fieldset>
      )}
    </div>
  );
}

function Cut({
  crop,
  canvas,
  drawn,
  share,
  background,
  className,
}: {
  crop: PercentCrop;
  canvas: HTMLCanvasElement | null;
  drawn: number;
  share: number;
  background?: string;
  className?: string;
}) {
  const own = useRef<HTMLCanvasElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: drawn says the picture on the canvas is new
  useEffect(() => {
    const target = own.current;
    if (!target || !canvas) return;
    const box = toPixels(crop, [canvas.width, canvas.height]);
    if (box.width < 1 || box.height < 1) return;
    target.width = 400;
    target.height = Math.max(1, Math.round((400 * box.height) / box.width));
    const pen = target.getContext("2d");
    if (!pen) return;
    if (background) {
      pen.fillStyle = background;
      pen.fillRect(0, 0, target.width, target.height);
    }
    const w = target.width * share;
    const h = target.height * share;
    pen.drawImage(canvas, box.x, box.y, box.width, box.height, (target.width - w) / 2, (target.height - h) / 2, w, h);
  }, [crop, canvas, drawn, share, background]);
  return <canvas ref={own} role="img" aria-label="Preview" className={className} />;
}
