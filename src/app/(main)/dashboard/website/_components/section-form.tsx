"use client";

// Draws one section's fields from the backend's description of them.

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FieldInfo } from "@/lib/api/website";
import { cn } from "@/lib/utils";

import { HeroPreview } from "./hero-preview";
import { ImageField } from "./image-field";
import { MenuField } from "./menu-field";
import { SharingPreview } from "./sharing-preview";
import { groupOf, useValue, useWebsite } from "./website-store";

export function SectionForm({ section }: { section: string }) {
  const info = useWebsite((store) => store.schema?.sections.find((item) => item.key === section));
  if (!info) return <p className="text-muted-foreground">These settings aren&apos;t available on the server yet.</p>;

  const groups = new Map<string, FieldInfo[]>();
  for (const field of info.fields) {
    const title = groupOf(section, field);
    groups.set(title, [...(groups.get(title) ?? []), field]);
  }

  return [...groups].map(([title, fields]) => {
    const hero = fields.find((field) => field.key === "hero_image" && field.kind === "hero");
    const preview = hero ? <HeroPreview section={section} /> : section === "sharing" ? <SharingPreview /> : null;
    return (
      <Card key={title}>
        {title && (
          <CardHeader>
            <CardTitle>
              <h2>{title}</h2>
            </CardTitle>
          </CardHeader>
        )}
        <CardContent className={cn(preview && "grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
          <FieldGroup>
            {fields.map((field) => (
              <OneField key={field.key} section={section} field={field} />
            ))}
          </FieldGroup>
          {preview}
        </CardContent>
      </Card>
    );
  });
}

function OneField({ section, field }: { section: string; field: FieldInfo }) {
  if (field.type === "image") return <ImageField section={section} field={field} />;
  if (field.type === "menu") return <MenuField section={section} field={field} />;
  return <TextField section={section} field={field} />;
}

const INPUTS = { url: "url", email: "email", phone: "tel" } as const;

function TextField({ section, field }: { section: string; field: FieldInfo }) {
  const value = useValue<string>(section, field.key) ?? "";
  const errors = useWebsite((store) => store.errors[section]?.[field.key]);
  const edit = useWebsite((store) => store.edit);
  const id = `${section}-${field.key}`;
  const limit = field.type === "text" ? field.max_length : undefined;
  const left = limit ? limit - value.length : null;
  const shared = {
    id,
    value,
    "aria-invalid": !!errors,
    "aria-describedby": `${id}-help`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      edit(section, field.key, event.target.value),
  };
  return (
    <Field data-invalid={!!errors}>
      <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
      {field.multiline ? (
        <Textarea rows={3} {...shared} />
      ) : (
        <Input type={field.type === "text" ? "text" : INPUTS[field.type as keyof typeof INPUTS]} {...shared} />
      )}
      <FieldDescription id={`${id}-help`} className="flex justify-between gap-4">
        <span>{field.help}</span>
        {left !== null && limit && left <= Math.max(10, limit / 4) && (
          <span className={cn("shrink-0 tabular-nums", left < 0 && "text-destructive")}>
            {left < 0 ? `${-left} too many` : `${left} left`}
          </span>
        )}
      </FieldDescription>
      {errors && <FieldError errors={errors.map((message) => ({ message }))} />}
    </Field>
  );
}
