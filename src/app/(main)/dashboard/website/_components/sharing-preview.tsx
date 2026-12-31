"use client";

import type { ImageValue } from "@/lib/api/website";

import { useValue } from "./website-store";

export function SharingPreview() {
  const title = useValue<string>("sharing", "title");
  const description = useValue<string>("sharing", "description");
  const image = useValue<ImageValue | null>("sharing", "image");
  const site = useValue<string>("brand", "site_name");
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="mb-2 font-medium text-sm">On Google</h3>
        <div className="rounded-lg border bg-white p-4 text-[#202124]">
          <p className="text-sm">{site}</p>
          <p className="text-[#4d5156] text-xs">www.redrocksafrica.com</p>
          <p className="mt-1 text-[#1a0dab] text-lg leading-snug">{title}</p>
          <p className="mt-1 text-[#4d5156] text-sm">{description}</p>
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-medium text-sm">In a message</h3>
        <div className="max-w-80 overflow-hidden rounded-lg border bg-white text-[#202124]">
          {image ? (
            // biome-ignore lint/performance/noImgElement: a small preview straight from the API
            <img src={image.files.main.url} alt="" className="aspect-[1200/630] w-full object-cover" />
          ) : (
            <div className="flex aspect-[1200/630] items-center justify-center bg-neutral-100 px-6 text-center text-neutral-600 text-sm">
              Without a picture, only the words are shown.
            </div>
          )}
          <div className="p-3">
            <p className="font-medium text-sm leading-snug">{title}</p>
            <p className="mt-0.5 line-clamp-2 text-[#4d5156] text-xs">{description}</p>
            <p className="mt-1 text-[#4d5156] text-xs">www.redrocksafrica.com</p>
          </div>
        </div>
      </div>
    </div>
  );
}
