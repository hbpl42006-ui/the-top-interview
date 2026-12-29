"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Input, Select } from "@/components/admin/ui";
import type { StateRow } from "@/lib/admin/types";

function Chips({ items, onRemove }: { items: { id: string; label: string }[]; onRemove: (id: string) => void }) {
  if (items.length === 0) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item.id} className="flex items-center rounded-sm bg-surface-muted pl-2.5 text-[15px] font-semibold">
          {item.label}
          <button type="button" aria-label={`Remove ${item.label}`} onClick={() => onRemove(item.id)} className="flex h-9 w-9 items-center justify-center text-muted hover:text-foreground"><X size={15} /></button>
        </li>
      ))}
    </ul>
  );
}

export function LocationPicker({ id, states, value, onChange }: { id: string; states: StateRow[]; value: string[]; onChange: (ids: string[]) => void }) {
  const cities = new Map(states.flatMap((state) => state.cities.map((city) => [city.id, city.name] as const)));
  return (
    <>
      <Chips items={value.map((cityId) => ({ id: cityId, label: cities.get(cityId) ?? "Unknown place" }))} onRemove={(cityId) => onChange(value.filter((other) => other !== cityId))} />
      <Select id={id} value="" onChange={(event) => event.target.value && onChange([...value, event.target.value])}>
        <option value="">{value.length ? "Add another place" : "Choose a place"}</option>
        {states.map((state) => (
          <optgroup key={state.id} label={state.name}>
            {state.cities.filter((city) => !value.includes(city.id)).map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
          </optgroup>
        ))}
      </Select>
    </>
  );
}

export function TagInput({ id, value, onChange }: { id: string; value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  function add(raw: string) {
    const next = raw.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean);
    const known = new Set(value.map((tag) => tag.toLowerCase()));
    onChange([...value, ...next.filter((tag) => !known.has(tag.toLowerCase()))].slice(0, 20));
    setText("");
  }
  return (
    <>
      <Chips items={value.map((tag) => ({ id: tag, label: tag }))} onRemove={(tag) => onChange(value.filter((other) => other !== tag))} />
      <Input
        id={id}
        value={text}
        maxLength={60}
        placeholder="Type and press Enter"
        onChange={(event) => (event.target.value.includes(",") ? add(event.target.value) : setText(event.target.value))}
        onKeyDown={(event) => {
          // While a Hindi keyboard is still composing a word, Enter belongs to it.
          if (event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (text.trim()) add(text);
          }
        }}
        onBlur={() => text.trim() && add(text)}
      />
    </>
  );
}
