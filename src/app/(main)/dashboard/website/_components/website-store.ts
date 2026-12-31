"use client";

// Edits live here, not in the forms, so moving between Brand, Menu and
// Pages never loses anything. One Save sends everything that was touched.

import { create } from "zustand";

import { ApiError } from "@/lib/api/client";
import {
  type FieldInfo,
  type FieldValue,
  getWebsite,
  getWebsiteSchema,
  saveWebsite,
  type WebsiteContent,
  type WebsiteSchema,
  type WebsiteState,
} from "@/lib/api/website";
import { getStoredUser } from "@/lib/auth/auth-storage";

import { notify } from "./notify";

type Errors = Record<string, Record<string, string[]>>;

interface WebsiteStore {
  userId: number | null;
  schema: WebsiteSchema | null;
  state: WebsiteState | null;
  edits: WebsiteContent;
  errors: Errors;
  loadError: string | null;
  saving: boolean;
  load: () => Promise<void>;
  edit: (section: string, field: string, value: FieldValue) => void;
  accept: (state: WebsiteState) => void;
  save: () => Promise<boolean>;
}

export const useWebsite = create<WebsiteStore>()((set, get) => ({
  userId: null,
  schema: null,
  state: null,
  edits: {},
  errors: {},
  loadError: null,
  saving: false,

  load: async () => {
    const userId = getStoredUser()?.id ?? null;
    // Somebody else logged in on this computer: start clean.
    if (userId !== get().userId) set({ userId, state: null, edits: {}, errors: {} });
    set({ loadError: null });
    try {
      const [schema, state] = await Promise.all([getWebsiteSchema(), getWebsite()]);
      set({ schema, state });
    } catch (error) {
      set({ loadError: messageOf(error, "Could not load the website settings.") });
    }
  },

  edit: (section, field, value) => {
    const { edits, errors, state } = get();
    const fields = { ...edits[section], [field]: value };
    // Typed back to what is saved: no longer an edit.
    if (JSON.stringify(value) === JSON.stringify(state?.draft[section]?.[field])) delete fields[field];
    const { [field]: _fixed, ...otherErrors } = errors[section] ?? {};
    const next = { ...edits, [section]: fields };
    if (!Object.keys(fields).length) delete next[section];
    set({ edits: next, errors: { ...errors, [section]: otherErrors } });
  },

  accept: (state) => set({ state, edits: {}, errors: {} }),

  save: async () => {
    const { edits, saving, schema } = get();
    if (saving) return false;
    if (!Object.keys(edits).length) return true;
    set({ saving: true });
    try {
      const state = await saveWebsite(edits);
      // Keep anything typed while the save was on its way.
      const later: WebsiteContent = {};
      for (const [section, fields] of Object.entries(get().edits)) {
        for (const [field, value] of Object.entries(fields)) {
          if (edits[section]?.[field] !== value) later[section] = { ...later[section], [field]: value };
        }
      }
      set({ state, edits: later, errors: {} });
      return !Object.keys(later).length;
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && error.data) {
        const errors = error.data as Errors;
        set({ errors });
        const names = Object.entries(errors).flatMap(([section, fields]) =>
          Object.keys(fields).map((field) => labelOf(schema, `${section}.${field}`)),
        );
        notify.error("Not saved yet. Please check:", names.join("; "));
        // Wait for the messages to be drawn, then go to the first one.
        setTimeout(() => document.querySelector("[data-invalid=true]")?.scrollIntoView({ block: "center" }), 50);
      } else {
        notify.error(messageOf(error, "Could not save. Please try again."));
      }
      return false;
    } finally {
      set({ saving: false });
    }
  },
}));

export function messageOf(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

/** "home.hero_heading" -> "Home page: Main heading" */
export function labelOf(schema: WebsiteSchema | null, path: string) {
  const [sectionKey, fieldKey] = path.split(".");
  const section = schema?.sections.find((item) => item.key === sectionKey);
  const field = section?.fields.find((item) => item.key === fieldKey);
  if (!section || !field) return path;
  if (section.label === field.label) return field.label;
  const group = groupOf(section.key, field);
  const place = PAGE_SECTIONS.includes(section.key) && group !== TOP ? `${section.label}, ${group}` : section.label;
  return `${place}: ${field.label}`;
}

// ---- Which card a field belongs to ----

export const PAGE_SECTIONS = ["home", "crafts", "porters", "dancers"];
const TOP = "Top of the page";
const PAGE_GROUPS: Record<string, string> = {
  hero: TOP,
  crafts: "Crafts",
  porters: "Porters",
  dancers: "Dancers",
  parks: "Parks",
  join: "Sign up to sell",
  story: "Weaving story",
  sell: "Sell with us",
  who: "Section headings",
  why: "Section headings",
  book: "Section headings",
};
const SOCIAL = ["facebook", "instagram", "tiktok", "youtube", "x"];

export function groupOf(section: string, field: FieldInfo) {
  if (PAGE_SECTIONS.includes(section)) return PAGE_GROUPS[field.key.split("_")[0]] ?? "More";
  if (section === "brand") return field.type === "image" ? "Logo and app icon" : "Name";
  if (section === "contact") {
    if (SOCIAL.includes(field.key)) return "Social media";
    return field.key.startsWith("footer") ? "Footer" : "Contact";
  }
  return "";
}

/** The value on screen: the edit if there is one, otherwise what is saved. */
export function useValue<T extends FieldValue>(section: string, field: string): T {
  return useWebsite((store) =>
    store.edits[section] && field in store.edits[section]
      ? store.edits[section][field]
      : (store.state?.draft[section]?.[field] ?? null),
  ) as T;
}
