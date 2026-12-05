// Categories on the contents page that use the generic picture grid (everything added after the first
// version of the site). Each one reads either one artwork type from /api/getAllArt ("art:<type>")
// or a whole table from /api/getGallery/<admin collection key>.

export interface GalleryItem {
  id: string;
  title: string;
  imageUrl: string;
  tags: string[];
  tags_Bangla: string[];
  [field: string]: any;
}

export interface GalleryCategory {
  name: string;                               // menu label / heading ("Showing ...")
  key: string;                                // "art:prints" or a key for /api/getGallery/<key>
  lines: (item: GalleryItem) => string[];     // text under the picture; the first line is the title
  contain?: boolean;                          // show the whole picture (wide banners) instead of cropping it
}

const join = (...parts: (string | undefined | null)[]) => parts.filter((p) => p && String(p).trim()).join(" | ");
const bangla = (s?: string) => (s ? `( ${s} )` : "");

const artLines = (a: GalleryItem) => [join(a.title, a.year), bangla(a.title_Bangla), join(a.medium, a.measurement)];

export const GALLERY: GalleryCategory[] = [
  { name: "Prints", key: "art:prints", lines: artLines },
  { name: "Layouts of Paintings", key: "art:layouts", lines: artLines },
  { name: "Logos", key: "logos", lines: (a) => [a.title, join(a.date, a.medium)] },
  { name: "Portraits", key: "portraits", lines: (a) => [join(a.title, a.date), a.where_used, join(a.organization, a.author)] },
  { name: "Textiles & Garments", key: "textiles", lines: (a) => [join(a.title, a.type), join(a.medium, a.material), a.measurement] },
  { name: "Calligraphy & Typography", key: "calligraphy", lines: (a) => [join(a.title, a.date), a.organization] },
  {
    name: "Master Heads & Page Makeup", key: "master-heads", contain: true,
    lines: (a) => [join(a.title, a.date), a.editor ? `Editor: ${a.editor}` : ""],
  },
  { name: "Record Sleeves & Crest Design", key: "crest-designs", lines: (a) => [join(a.title, a.date), a.subtitle, a.organization] },
  { name: "Creative Photographs", key: "photographs", lines: (a) => [join(a.title, a.date), a.subtitle, a.publisher] },
  { name: "Tahera Khanam's Paintings", key: "tahera-arts", lines: artLines },
];

/** Keys that need their own request (the art: ones come with /api/getAllArt). */
export const GALLERY_FETCH_KEYS = GALLERY.map((g) => g.key).filter((k) => !k.startsWith("art:"));

export function findGallery(name: string): GalleryCategory | undefined {
  return GALLERY.find((g) => g.name === name);
}

/** Text lines under a picture, without the empty ones. */
export function galleryLines(g: GalleryCategory, item: GalleryItem): string[] {
  return g.lines(item).map((l) => (l ?? "").trim()).filter(Boolean);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Fancybox caption (HTML) for a picture: its lines, then the tags. */
export function galleryCaption(g: GalleryCategory, item: GalleryItem): string {
  const lines = galleryLines(g, item).map(escapeHtml).join("<br>");
  const tags = [item.tags?.join(", "), item.tags_Bangla?.join(", ")].filter(Boolean).map((t) => escapeHtml(t!)).join(" | ");
  return `<div style='text-align: center;'>${lines}${tags ? `<br><div style='color: #fde68a;'>${tags}</div>` : ""}</div>`;
}

/** Description + source shown under a painting in the lightbox (HTML, escaped). */
export function descriptionCaption(description?: string, publication?: string): string {
  if (!description) return "";
  return `<div style='max-width: 48rem; margin: 0.75rem auto 0; text-align: justify; font-size: 0.9em;'>${escapeHtml(description)}${
    publication ? `<div style='text-align: right; font-style: italic; margin-top: 0.25rem;'>— ${escapeHtml(publication)}</div>` : ""
  }</div>`;
}
