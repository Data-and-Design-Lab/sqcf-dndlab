// One place that describes every content category the admin panel manages.
// The admin sidebar, tables, forms, CSV import and the generic CRUD API are all
// driven from this file. Safe to import from both client and server code.

export type FieldType =
  | "text"      // single line
  | "textarea"  // a few lines (descriptions)
  | "longtext"  // long body text (writings)
  | "tags"      // string[] stored as Postgres text[]
  | "media"     // relative path inside the media folder, e.g. "paintings/IMG_1.jpg"
  | "url"
  | "select"    // free text with suggestions
  | "number"    // whole number, empty = null
  | "checkbox"; // yes / no

export interface Field {
  name: string;            // Prisma field / DB column
  label: string;
  type: FieldType;
  required?: boolean;
  bangla?: boolean;        // renders with Bangla font hint
  options?: string[];      // for "select"
  placeholder?: string;
  help?: string;           // short hint under the field
  csv?: string[];          // CSV header names accepted for this field (first = template header)
}

/** A row in the form: one field, or several fields side by side. */
export type FieldRow = Field | Field[];

export interface Collection {
  key: string;             // URL slug: /admin/<key>
  label: string;
  singular: string;
  group: string;
  model: string;           // Prisma client delegate name, e.g. "art", "bookCover"
  where?: Record<string, string>; // fixed filter + value forced on create (e.g. arts.type)
  mediaFolder: string;     // default upload folder for this category
  uppercaseTitle?: boolean;
  rows: FieldRow[];
  listColumns: string[];   // extra columns shown in the table (besides image + title)
}

// ---------- reusable field builders ----------

const title = (label = "Title"): Field => ({
  name: "title", label, type: "text", required: true,
  csv: ["Title", "Title in English", "Title (English)"],
});
const pair = (name: string, labelEn: string, csvEn: string[], csvBn: string[]): Field[] => [
  { name, label: `${labelEn} (English)`, type: "text", csv: csvEn },
  { name: `${name}_Bangla`, label: `${labelEn} (Bangla)`, type: "text", bangla: true, csv: csvBn },
];
const year = () => pair("year", "Year", ["Year in English", "Year (English)", "Year"], ["Year in Bangla", "Year (Bangla)"]);
const measurement = () => pair("measurement", "Measurement",
  ["Measurement in English", "Measurement (English)", "Measurement"], ["Measurement in Bangla", "Measurement (Bangla)"]);
const medium = () => pair("medium", "Medium",
  ["Media in English", "Medium in English", "Medium (English)", "Medium"], ["Media in Bangla", "Medium in Bangla", "Medium (Bangla)"]);
const image = (label = "Image / video"): Field => ({
  name: "imageUrl", label, type: "media", csv: ["Image File Name", "Image name", "Image"],
});
const tags = (): Field[] => [
  { name: "tags", label: "Tags (English)", type: "tags", csv: ["Tags in English", "Tags (English)", "Tags"] },
  { name: "tags_Bangla", label: "Tags (Bangla)", type: "tags", bangla: true, csv: ["Tags in Bangla", "Tags (Bangla)"] },
];
const text = (name: string, label: string, csv: string[] = [], extra: Partial<Field> = {}): Field => ({
  name, label, type: "text", csv, ...extra,
});
const link = (): Field => ({ name: "link", label: "Web link", type: "url", csv: ["Web Link", "Link"] });
const date = (label = "Date"): Field => text("date", label, ["Date", "Publication Date", "Date in English"]);

// ---------- artworks (all stored in the "arts" table, split by `type`) ----------

const artRows = (): FieldRow[] => [
  [title("Title (English)"), { name: "title_Bangla", label: "Title (Bangla)", type: "text", bangla: true, csv: ["Title in Bangla", "Title (Bangla)"] }],
  image(),
  year(),
  medium(),
  measurement(),
  { name: "description", label: "Description", type: "textarea", csv: ["Description"] },
  text("publication", "Publication", ["Publication"]),
  tags(),
];

// Which artworks the landing page slideshow and the home page show (only the "arts" table has these).
const featuredRow = (): Field[] => [
  {
    name: "landingOrder", label: "Landing page position", type: "number", placeholder: "Not shown",
    help: "1 = first slide of the landing page. Leave empty to keep it off the landing page.",
    csv: ["Landing Page Position"],
  },
  {
    name: "featuredHome", label: "Show on home page", type: "checkbox",
    help: "The big picture on the home page. If several are ticked, the most recently edited one is used.",
    csv: ["Show on Home Page"],
  },
];

const artCollection = (key: string, label: string, singular: string): Collection => ({
  key, label, singular, group: "Artworks", model: "art",
  where: { type: key }, mediaFolder: key, uppercaseTitle: true,
  rows: [...artRows(), featuredRow()], listColumns: ["year", "medium", "landingOrder"],
});

// ---------- writings ----------

const writingRows = (opts: { author?: boolean; category?: boolean }): FieldRow[] => [
  [title(), text("subtitle", "Subtitle", ["Subtitle"])],
  opts.category
    ? [{ name: "category", label: "Category", type: "select", options: ["Poems", "Prose", "Juvenile Literature"], csv: ["Category"] },
       text("publisher", "Organization / person / publisher", ["Organization/Person/Publisher", "Publisher"])]
    : text("publisher", "Organization / person / publisher", ["Organization/Person/Publisher", "Publisher"]),
  ...(opts.author ? [text("author", "Author / editor", ["Author/Editor", "Author"])] : []),
  [text("date", "Date (English)", ["Date in English", "Date"]), text("date_Bangla", "Date (Bangla)", ["Date in Bangla"], { bangla: true })],
  link(),
  { name: "text", label: "Text", type: "longtext", bangla: true, csv: ["Bangla Text", "Text"] },
  [image("Image (optional)"), text("imageAlt", "Image caption", ["Image Caption", "Caption"])],
  tags(),
];

// ---------- every category ----------

export const COLLECTIONS: Collection[] = [
  artCollection("paintings", "Paintings", "painting"),
  artCollection("drawings", "Drawings", "drawing"),
  artCollection("sketches", "Sketches", "sketch"),
  artCollection("layouts", "Layouts of Paintings", "layout"),
  artCollection("prints", "Prints", "print"),

  {
    key: "book-covers", label: "Book Covers", singular: "book cover", group: "Graphic Design",
    model: "bookCover", mediaFolder: "book_covers",
    rows: [
      title(),
      image(),
      [text("author", "Author / editor", ["Author/Editor", "Author"]), text("publisher", "Publisher", ["Publisher"])],
      date("Publication date"),
      [text("type", "Type (English)", ["Type (English)", "Type"]), text("type_Bangla", "Type (Bangla)", ["Type (Bangla)"], { bangla: true })],
      tags(),
    ],
    listColumns: ["author", "date"],
  },
  {
    key: "posters", label: "Posters", singular: "poster", group: "Graphic Design",
    model: "poster", mediaFolder: "posters",
    rows: [
      title(),
      image(),
      [text("category", "Category", ["Category"]), text("for_whom", "For whom", ["For Whom"])],
      year(),
      measurement(),
      tags(),
    ],
    listColumns: ["category", "year"],
  },
  {
    key: "illustrations", label: "Illustrations & Cards", singular: "illustration", group: "Graphic Design",
    model: "illustrationCard", mediaFolder: "illustration_cards",
    rows: [
      [title(), text("subtitle", "Subtitle", ["Subtitle"])],
      image(),
      text("publisher", "Organization / person / publisher", ["Organization/Person/Publisher", "Publisher"]),
      year(),
      tags(),
    ],
    listColumns: ["publisher", "year"],
  },
  {
    key: "logos", label: "Logos", singular: "logo", group: "Graphic Design",
    model: "logo", mediaFolder: "logos",
    rows: [title(), image(), date(), medium(), measurement(), tags()],
    listColumns: ["date", "medium"],
  },
  {
    key: "master-heads", label: "Master Heads & Page Make-up", singular: "master head", group: "Graphic Design",
    model: "masterHead", mediaFolder: "master_heads",
    rows: [title(), image(), [text("editor", "Editor", ["Editor"]), date()], link(), medium(), measurement(), tags()],
    listColumns: ["editor", "date"],
  },
  {
    key: "calligraphy", label: "Calligraphy & Typography", singular: "calligraphy", group: "Graphic Design",
    model: "calligraphy", mediaFolder: "calligraphies",
    rows: [title(), image(), [text("organization", "Organization", ["Organization"]), date()], link(), tags()],
    listColumns: ["organization", "date"],
  },
  {
    key: "portraits", label: "Portraits", singular: "portrait", group: "Graphic Design",
    model: "portrait", mediaFolder: "portraits",
    rows: [
      title(), image(),
      [text("author", "Author", ["Author"]), text("organization", "Organization", ["Organization"])],
      [text("where_used", "Where used", ["Where Used"]), date()],
      link(), measurement(), tags(),
    ],
    listColumns: ["author", "date"],
  },
  {
    key: "crest-designs", label: "Record Sleeves & Crest Design", singular: "crest design", group: "Graphic Design",
    model: "crestDesign", mediaFolder: "crest_designs",
    rows: [
      [title(), text("subtitle", "Subtitle", ["Subtitle"])], image(),
      [text("organization", "Organization", ["Organization"]), text("collector", "Collector", ["Collector"])],
      date(), tags(),
    ],
    listColumns: ["organization", "date"],
  },
  {
    key: "textiles", label: "Textiles & Garments", singular: "textile", group: "Graphic Design",
    model: "textile", mediaFolder: "textiles",
    rows: [title(), image(), [text("type", "Type", ["Type"]), text("material", "Material", ["Material"])], medium(), measurement(), tags()],
    listColumns: ["type", "material"],
  },

  {
    key: "photographs", label: "Photographs", singular: "photograph", group: "Photographs",
    model: "photograph", mediaFolder: "photographs",
    rows: [
      [title(), text("subtitle", "Subtitle", ["Subtitle"])], image(),
      [date(), text("publisher", "Publisher", ["Publisher"])],
      link(),
      { name: "details", label: "Details", type: "textarea", csv: ["Details"] },
      measurement(), tags(),
    ],
    listColumns: ["date", "publisher"],
  },

  {
    key: "writings-by-qc", label: "Writings by Qayyum Chowdhury", singular: "writing", group: "Writings",
    model: "writingByQC", mediaFolder: "writings",
    rows: writingRows({ category: true }), listColumns: ["category", "date"],
  },
  {
    key: "writings-on-qc", label: "Writings on Qayyum Chowdhury", singular: "writing", group: "Writings",
    model: "writingOnQC", mediaFolder: "writings",
    rows: writingRows({ author: true }), listColumns: ["author", "date"],
  },
  {
    key: "writings-by-tc", label: "Writings by Tahera Chowdhury", singular: "writing", group: "Writings",
    model: "writingByTC", mediaFolder: "writings",
    rows: writingRows({ category: true }), listColumns: ["category", "date"],
  },

  {
    key: "tahera-arts", label: "Tahera Chowdhury — Artworks", singular: "artwork", group: "Tahera Chowdhury",
    model: "taheraArt", mediaFolder: "tahera_arts", uppercaseTitle: true,
    rows: [
      ...artRows().slice(0, 1),
      [image(), { name: "type", label: "Type", type: "select", options: ["paintings", "drawings", "sketches", "prints"], csv: ["Type"] }],
      ...artRows().slice(2),
    ],
    listColumns: ["type", "year"],
  },
];

export const GROUPS = Array.from(new Set(COLLECTIONS.map((c) => c.group)));

export function getCollection(key: string): Collection | undefined {
  return COLLECTIONS.find((c) => c.key === key);
}

export function allFields(c: Collection): Field[] {
  return c.rows.flatMap((r) => (Array.isArray(r) ? r : [r]));
}

/** Every distinct Prisma model with the field names that hold media paths. */
export function mediaModels(): { model: string; fields: string[] }[] {
  const map = new Map<string, Set<string>>();
  for (const c of COLLECTIONS) {
    const set = map.get(c.model) ?? new Set<string>();
    allFields(c).filter((f) => f.type === "media").forEach((f) => set.add(f.name));
    map.set(c.model, set);
  }
  return Array.from(map, ([model, fields]) => ({ model, fields: Array.from(fields) }));
}

/** Turn whatever the client sent into a clean record for Prisma (all fields present, right types). */
export function sanitizeRecord(c: Collection, input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of allFields(c)) {
    const v = input[f.name];
    if (f.type === "tags") {
      const arr = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
      out[f.name] = arr.map((t) => String(t).trim()).filter(Boolean);
    } else if (f.type === "number") {
      const n = typeof v === "number" ? v : parseInt(String(v ?? "").trim(), 10);
      out[f.name] = Number.isFinite(n) ? Math.trunc(n) : null;
    } else if (f.type === "checkbox") {
      out[f.name] = v === true || ["true", "yes", "y", "1", "x"].includes(String(v ?? "").trim().toLowerCase());
    } else {
      out[f.name] = v == null ? "" : String(v).trim();
    }
  }
  if (c.uppercaseTitle && typeof out.title === "string") out.title = out.title.toUpperCase();
  if (c.where) Object.assign(out, c.where);
  return out;
}

/** Map one parsed CSV row (header -> value) to a record. Bare image file names get the category folder. */
export function csvRowToRecord(c: Collection, row: Record<string, string>): Record<string, unknown> {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const lookup = new Map(Object.entries(row).map(([k, v]) => [norm(k), v]));
  const rec: Record<string, unknown> = {};
  for (const f of allFields(c)) {
    const keys = [...(f.csv ?? []), f.label, f.name];
    const hit = keys.map((k) => lookup.get(norm(k))).find((v) => v !== undefined);
    let v = (hit ?? "").trim();
    if (f.type === "media" && v && !v.includes("/")) v = `${c.mediaFolder}/${v}`;
    rec[f.name] = v;
  }
  return sanitizeRecord(c, rec);
}

/** CSV header line for a downloadable template. */
export function csvTemplateHeaders(c: Collection): string[] {
  return allFields(c).map((f) => f.csv?.[0] ?? f.label);
}
