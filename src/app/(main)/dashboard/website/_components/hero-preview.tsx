"use client";

// A small likeness of the top of a page on a computer and a phone, so the
// words can be judged against the photo while typing.

import type { ImageValue } from "@/lib/api/website";
import { cn } from "@/lib/utils";

import { useValue } from "./website-store";

export function HeroPreview({ section }: { section: string }) {
  const heading = useValue<string>(section, "hero_heading");
  const text = useValue<string>(section, "hero_text");
  const image = useValue<ImageValue | null>(section, "hero_image");
  return (
    <div className="flex flex-col gap-3 lg:sticky lg:top-16 lg:self-start">
      <div className="flex items-end gap-4">
        <Screen label="Computer" file={image?.files.wide_small.url} {...{ heading, text, image }} />
        <Screen label="Phone" phone file={image?.files.phone_small.url} {...{ heading, text, image }} />
      </div>
      <p className="text-muted-foreground text-sm">
        {image
          ? "A rough guide. Preview shows the real page."
          : "The dark background stands in for the photo that is on the website now."}
      </p>
    </div>
  );
}

function Screen({
  label,
  phone,
  file,
  heading,
  text,
  image,
}: {
  label: string;
  phone?: boolean;
  file?: string;
  heading: string;
  text: string;
  image: ImageValue | null;
}) {
  return (
    <figure className={cn("@container min-w-0", phone ? "w-[24%]" : "flex-1")}>
      <div
        className={cn(
          "relative overflow-hidden bg-[#0e1d1b] text-white",
          phone ? "aspect-[9/19] rounded-lg" : "aspect-[16/10] rounded-md",
        )}
      >
        {file && image && (
          // biome-ignore lint/performance/noImgElement: a small preview straight from the API
          <img
            src={file}
            alt=""
            className="absolute inset-0 size-full object-cover"
            style={{ objectPosition: `${image.focus.x}% ${image.focus.y}%` }}
          />
        )}
        <div
          className={cn(
            "absolute inset-0",
            phone ? "bg-linear-to-b from-black/60 to-black/10" : "bg-linear-to-r from-black/60 to-transparent",
          )}
        />
        <div className={cn("relative", phone ? "px-[6cqw] pt-[26cqw]" : "w-[62%] px-[5cqw] pt-[11cqw]")}>
          <p className={cn("font-semibold leading-none tracking-tight", phone ? "text-[12cqw]" : "text-[5.6cqw]")}>
            {heading}
          </p>
          <p className={cn("leading-snug", phone ? "mt-[4cqw] text-[5.2cqw]" : "mt-[2cqw] text-[1.9cqw]")}>{text}</p>
        </div>
      </div>
      <figcaption className="mt-1.5 text-center text-muted-foreground text-xs">{label}</figcaption>
    </figure>
  );
}
