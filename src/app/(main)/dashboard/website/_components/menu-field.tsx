"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { GripVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { FieldInfo, MenuItem } from "@/lib/api/website";
import { cn } from "@/lib/utils";

import { useValue, useWebsite } from "./website-store";

const OPENS: Record<string, string> = {
  crafts: "Crafts page",
  porters: "Porters page",
  dancers: "Dancers page",
  parks: "Parks, on the home page",
  sell: "Sign up to sell, on the home page",
};

export function MenuField({ section, field }: { section: string; field: FieldInfo }) {
  const items = useValue<MenuItem[]>(section, field.key);
  const errors = useWebsite((store) => store.errors[section]?.[field.key]);
  const edit = useWebsite((store) => store.edit);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const keys = items.map((item) => item.key);

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    edit(section, field.key, arrayMove(items, keys.indexOf(String(active.id)), keys.indexOf(String(over.id))));
  }

  const change = (key: string, part: Partial<MenuItem>) =>
    edit(
      section,
      field.key,
      items.map((item) => (item.key === key ? { ...item, ...part } : item)),
    );

  return (
    <div className="flex flex-col gap-4">
      <DndContext
        id="website-menu"
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={keys} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <MenuRow key={item.key} item={item} max={field.max_length} onChange={(part) => change(item.key, part)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <FieldDescription>
        {field.help} Hidden pages can still be opened from a link. Names can have up to {field.max_length} characters.
      </FieldDescription>
      {errors && <FieldError errors={errors.map((message) => ({ message }))} />}
    </div>
  );
}

function MenuRow({
  item,
  max,
  onChange,
}: {
  item: MenuItem;
  max?: number;
  onChange: (part: Partial<MenuItem>) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.key,
  });
  const place = OPENS[item.key] ?? item.key;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: transform ? `translateY(${transform.y}px)` : undefined, transition }}
      className={cn("flex items-center gap-3 rounded-lg border bg-card p-2", isDragging && "relative z-10 shadow-lg")}
    >
      <Button
        ref={setActivatorNodeRef}
        variant="ghost"
        size="icon"
        className="cursor-grab touch-none text-muted-foreground"
        {...attributes}
        {...listeners}
        aria-label={`Move ${item.label}`}
      >
        <GripVertical />
      </Button>
      <div className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
        <Input
          aria-label={`Menu name for ${place}`}
          value={item.label}
          maxLength={max}
          onChange={(event) => onChange({ label: event.target.value })}
          className={cn("sm:max-w-56", !item.visible && "text-muted-foreground")}
        />
        <span className="truncate text-muted-foreground text-sm">Opens: {place}</span>
      </div>
      <span className="hidden w-14 text-right text-muted-foreground text-sm sm:block">
        {item.visible ? "Shown" : "Hidden"}
      </span>
      <Switch
        aria-label={`Show ${item.label} in the menu`}
        checked={item.visible}
        onCheckedChange={(visible) => onChange({ visible })}
      />
    </li>
  );
}
