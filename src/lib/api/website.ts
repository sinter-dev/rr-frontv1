// src/lib/api/website.ts
// Website Settings: what visitors see on www.redrocksafrica.com.
// The backend describes every field (schema), so the forms are drawn from
// that and a new field there appears here without a code change.

import { apiFetch } from "./client";

export interface FieldInfo {
  key: string;
  type: "text" | "url" | "email" | "phone" | "menu" | "image";
  label: string;
  help: string;
  required: boolean;
  default: unknown;
  max_length?: number;
  multiline?: boolean;
  kind?: string; // image fields: a key of image_kinds
}

export interface SectionInfo {
  key: string;
  label: string;
  fields: FieldInfo[];
}

export interface CropInfo {
  key: string;
  label: string;
  ratio: number | null; // width / height; null = any shape
  min_width: number;
}

export interface ImageKind {
  label: string;
  help: string;
  crops: CropInfo[];
}

export interface WebsiteSchema {
  sections: SectionInfo[];
  image_kinds: Record<string, ImageKind>;
  max_upload_bytes: number;
}

export interface ImageFile {
  url: string;
  width: number;
  height: number;
}

export interface ImageValue {
  id: number;
  alt: string;
  credit: string;
  focus: { x: number; y: number };
  files: Record<string, ImageFile>;
}

export interface MenuItem {
  key: string;
  label: string;
  visible: boolean;
}

export type FieldValue = string | MenuItem[] | ImageValue | null;
export type WebsiteContent = Record<string, Record<string, FieldValue>>;

export interface WebsiteState {
  draft: WebsiteContent;
  changed: string[]; // "home.hero_heading"
  has_changes: boolean;
  version: number | null;
  published_at: string | null;
  published_by: string | null;
  updated_at: string;
  updated_by: string | null;
}

export type WebsiteStateResponse = WebsiteState & { message: string };

export interface WebsiteVersion {
  id: number;
  note: string;
  published_at: string;
  published_by: string | null;
  is_live: boolean;
  changed: string[];
}

export interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WebsiteImage {
  id: number;
  kind: string;
  original: ImageFile;
  rotate: number;
  background: string;
  crops: Record<string, CropBox>;
  files: Record<string, ImageFile>;
}

export interface CropChoice {
  crops: Record<string, CropBox>;
  rotate: number;
  background: string;
}

const BASE = "/api/website-settings/";

export const getWebsiteSchema = () => apiFetch<WebsiteSchema>(`${BASE}schema/`);
export const getWebsite = () => apiFetch<WebsiteState>(BASE);
export const saveWebsite = (changes: WebsiteContent) =>
  apiFetch<WebsiteStateResponse>(BASE, { method: "PATCH", body: changes });
export const publishWebsite = (note: string) =>
  apiFetch<WebsiteStateResponse>(`${BASE}publish/`, { method: "POST", body: { note } });
export const discardWebsite = () => apiFetch<WebsiteStateResponse>(`${BASE}discard/`, { method: "POST" });
export const getPreviewLink = () => apiFetch<{ url: string }>(`${BASE}preview-link/`, { method: "POST" });

export const listVersions = () => apiFetch<WebsiteVersion[]>(`${BASE}versions/`);
export const restoreVersion = (id: number) =>
  apiFetch<WebsiteStateResponse>(`${BASE}versions/${id}/restore/`, { method: "POST" });

export const getImage = (id: number) => apiFetch<WebsiteImage>(`${BASE}images/${id}/`);
export const recropImage = (id: number, choice: CropChoice) =>
  apiFetch<WebsiteImage>(`${BASE}images/${id}/crop/`, { method: "POST", body: choice });

export function uploadImage(file: File, kind: string, choice: CropChoice) {
  const body = new FormData();
  body.set("file", file);
  body.set("kind", kind);
  body.set("crops", JSON.stringify(choice.crops));
  body.set("rotate", String(choice.rotate));
  body.set("background", choice.background);
  return apiFetch<WebsiteImage>(`${BASE}images/`, { method: "POST", body });
}
