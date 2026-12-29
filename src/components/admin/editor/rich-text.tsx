"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";
import { AdminModal } from "@/components/admin/admin-modal";
import { cleanPaste } from "@/components/admin/editor/clean-paste";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Button, Field, Input, Notice } from "@/components/admin/ui";
import type { ImageUploadContext } from "@/lib/image-upload";
import { cn } from "@/lib/utils";

const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    link: { openOnClick: false, autolink: true, defaultProtocol: "https", protocols: ["mailto", "tel"] },
  }),
  Image,
  Placeholder.configure({ placeholder: "Write the story here. You can paste from Word." }),
];

export function RichText({ initial, onChange, folder, editable }: { initial: string; onChange: (html: string) => void; folder: ImageUploadContext; editable: boolean }) {
  const [dialog, setDialog] = useState<"link" | "image" | null>(null);
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });

  const editor = useEditor({
    extensions,
    content: initial,
    editable,
    immediatelyRender: false, // the page is rendered on the server first
    editorProps: {
      attributes: { class: "story-body min-h-72 px-4 py-4 outline-none sm:px-5", role: "textbox", "aria-multiline": "true", "aria-label": "Story text", spellcheck: "true" },
      transformPastedHTML: cleanPaste,
      handleKeyDown: (_, event) => (event.ctrlKey || event.metaKey) && event.key === "Enter", // the publish shortcut, not a line break
    },
    onUpdate: ({ editor: current }) => report.current(current.isEmpty ? "" : current.getHTML()),
  });

  return (
    <div className="rounded-sm border border-border bg-background focus-within:border-accent">
      {editable && <Toolbar editor={editor} openDialog={setDialog} />}
      <EditorContent editor={editor} />
      {editor && <LinkDialog open={dialog === "link"} editor={editor} onClose={() => setDialog(null)} />}
      {editor && <ImageDialog open={dialog === "image"} editor={editor} folder={folder} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Toolbar({ editor, openDialog }: { editor: Editor | null; openDialog: (dialog: "link" | "image") => void }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      h2: current?.isActive("heading", { level: 2 }) ?? false,
      h3: current?.isActive("heading", { level: 3 }) ?? false,
      bold: current?.isActive("bold") ?? false,
      italic: current?.isActive("italic") ?? false,
      link: current?.isActive("link") ?? false,
      quote: current?.isActive("blockquote") ?? false,
      bullets: current?.isActive("bulletList") ?? false,
      numbers: current?.isActive("orderedList") ?? false,
      canUndo: current?.can().undo() ?? false,
      canRedo: current?.can().redo() ?? false,
    }),
  });
  const run = (command: (chain: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => () => editor && command(editor.chain().focus()).run();

  return (
    <div role="toolbar" aria-label="Text formatting" className="sticky top-16 z-10 flex flex-wrap border-b border-border bg-surface p-1">
      <Tool label="Heading" active={state?.h2} onClick={run((c) => c.toggleHeading({ level: 2 }))}><Heading2 size={19} /></Tool>
      <Tool label="Small heading" active={state?.h3} onClick={run((c) => c.toggleHeading({ level: 3 }))}><Heading3 size={19} /></Tool>
      <Tool label="Bold (Ctrl+B)" active={state?.bold} onClick={run((c) => c.toggleBold())}><Bold size={18} /></Tool>
      <Tool label="Italic (Ctrl+I)" active={state?.italic} onClick={run((c) => c.toggleItalic())}><Italic size={18} /></Tool>
      <Tool label="Link" active={state?.link} onClick={() => openDialog("link")}><Link2 size={18} /></Tool>
      <Tool label="Quote" active={state?.quote} onClick={run((c) => c.toggleBlockquote())}><Quote size={18} /></Tool>
      <Tool label="List" active={state?.bullets} onClick={run((c) => c.toggleBulletList())}><List size={19} /></Tool>
      <Tool label="Numbered list" active={state?.numbers} onClick={run((c) => c.toggleOrderedList())}><ListOrdered size={19} /></Tool>
      <Tool label="Add image" onClick={() => openDialog("image")}><ImagePlus size={19} /></Tool>
      <Tool label="Undo (Ctrl+Z)" disabled={!state?.canUndo} onClick={run((c) => c.undo())}><Undo2 size={18} /></Tool>
      <Tool label="Redo" disabled={!state?.canRedo} onClick={run((c) => c.redo())}><Redo2 size={18} /></Tool>
    </div>
  );
}

function Tool({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()} // keep the text selected
      onClick={onClick}
      className={cn("flex h-10 w-10 items-center justify-center rounded-sm transition disabled:opacity-35", active ? "bg-foreground text-background" : "hover:bg-surface-muted")}
    >
      {children}
    </button>
  );
}

function LinkDialog({ open, editor, onClose }: { open: boolean; editor: Editor; onClose: () => void }) {
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // React passes this up to the story form otherwise.
    event.stopPropagation();
    const typed = String(new FormData(event.currentTarget).get("url")).trim();
    const url = /^(https?:|mailto:|tel:)/i.test(typed) ? typed : `https://${typed}`;
    if (!URL.canParse(url)) return setError("This does not look like a web address.");
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) chain.insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href: url } }] }).run();
    else chain.setLink({ href: url }).run();
    setError("");
    onClose();
  }

  return (
    <AdminModal open={open} onClose={onClose} title="Link">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Web address" htmlFor="link-url" error={error}><Input id="link-url" name="url" required autoFocus inputMode="url" placeholder="https://" defaultValue={editor.getAttributes("link").href ?? ""} /></Field>
        <div className="flex justify-end gap-2">
          {editor.isActive("link") && <Button variant="secondary" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); onClose(); }}>Remove link</Button>}
          <Button type="submit">Add link</Button>
        </div>
      </form>
    </AdminModal>
  );
}

function ImageDialog({ open, editor, folder, onClose }: { open: boolean; editor: Editor; folder: ImageUploadContext; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function close() {
    setUrl("");
    setAlt("");
    setError("");
    onClose();
  }

  function insert() {
    if (!url) return setError("Choose an image first.");
    if (!alt.trim()) return setError("Describe the image in a few words, for readers who cannot see it.");
    editor.chain().focus().setImage({ src: url, alt: alt.trim() }).createParagraphNear().run();
    close();
  }

  return (
    <AdminModal open={open} onClose={close} title="Add image">
      <div className="space-y-4">
        <ImageUploadField name="body-image" label="Image" context={folder} value={url} onChange={setUrl} onUploadingChange={setUploading} />
        <Field label="Image description" htmlFor="body-image-alt" hint="What does the photo show? For example: Farmers standing in a flooded field"><Input id="body-image-alt" value={alt} onChange={(event) => setAlt(event.target.value)} /></Field>
        {error && <Notice>{error}</Notice>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>Cancel</Button><Button disabled={uploading} onClick={insert}>{uploading ? "Uploading..." : "Add to story"}</Button></div>
      </div>
    </AdminModal>
  );
}
