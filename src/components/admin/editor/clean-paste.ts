/**
 * Tidies text pasted from Word, Google Docs or a website before the editor
 * reads it. The editor itself already drops fonts, colours and unknown tags;
 * this keeps the parts it would otherwise misread.
 */
export function cleanPaste(html: string): string {
  const doc = new DOMParser().parseFromString(html.replace(/<!--[\s\S]*?-->/g, ""), "text/html");
  doc.querySelectorAll("style, script, meta, link, title, xml").forEach((node) => node.remove());

  // Google Docs wraps everything in <b style="font-weight:normal">, which would turn the whole story bold.
  doc.querySelectorAll<HTMLElement>("b, strong").forEach((node) => {
    if (/^(normal|[1-4]00)$/.test(node.style.fontWeight)) node.replaceWith(...node.childNodes);
  });

  // Word writes lists as ordinary paragraphs with a typed bullet or number.
  let list: HTMLElement | null = null;
  doc.querySelectorAll<HTMLElement>("p").forEach((paragraph) => {
    const isItem = /MsoList/i.test(paragraph.className) || /mso-list:\s*l\d/i.test(paragraph.getAttribute("style") ?? "");
    if (!isItem) return void (list = null);
    const marker = (paragraph.textContent ?? "").trim().match(/^([·•▪◦§o\-–]|\(?[\d०-९]+[.)]|[a-z][.)])\s*/i)?.[0] ?? "";
    const tag = /[\d०-९]/.test(marker) ? "ol" : "ul";
    if (!list || list.tagName.toLowerCase() !== tag || paragraph.previousElementSibling !== list) {
      list = doc.createElement(tag);
      paragraph.before(list);
    }
    // Remove the typed bullet and the spaces around it, which may be spread over several spans.
    let left = marker.trim().length;
    const walker = doc.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? "").trimStart();
      const cut = Math.min(left, text.length);
      left -= cut;
      node.textContent = text.slice(cut).trimStart();
      if (left === 0 && node.textContent) break;
    }
    const item = doc.createElement("li");
    const inner = doc.createElement("p");
    inner.append(...paragraph.childNodes);
    item.append(inner);
    list.append(item);
    paragraph.remove();
  });

  // Stories have two heading levels; the page title is the only h1.
  const rename = (selector: string, tag: string) =>
    doc.querySelectorAll(selector).forEach((node) => {
      const heading = doc.createElement(tag);
      heading.append(...node.childNodes);
      node.replaceWith(heading);
    });
  rename("h1, p.MsoTitle", "h2");
  rename("h4, h5, h6", "h3");

  // Pictures inside Word files point to the sender's computer and would show as broken.
  doc.querySelectorAll("img").forEach((image) => {
    if (!/^https:\/\//.test(image.getAttribute("src") ?? "")) image.remove();
  });
  doc.querySelectorAll("p").forEach((paragraph) => {
    if (!paragraph.textContent?.replace(/\u00a0/g, " ").trim() && !paragraph.querySelector("img")) paragraph.remove();
  });
  return doc.body.innerHTML;
}
