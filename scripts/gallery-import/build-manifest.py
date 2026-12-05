"""Build manifest.json for import.mjs from the client's material folder (SQCF-ArtGallery/).

    python scripts/gallery-import/build-manifest.py

Reads the QC *.xlsx sheets and the Word documents, matches each row to its picture in the folder and writes one
entry per new record. Rows whose picture is missing, and pictures without a row, are left out (listed at the end).
Records that are already on the site are skipped later by import.mjs, so this can include everything.
Needs: pip install openpyxl python-docx
"""
import json, os, re, sys, unicodedata

import docx
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "SQCF-ArtGallery")
OUT = os.path.join(HERE, "manifest.json")
sys.stdout.reconfigure(encoding="utf-8")
nfc = lambda s: unicodedata.normalize("NFC", s or "")  # য়/ড় come in two encodings in these files

BN = "০১২৩৪৫৬৭৮৯"
to_bn = lambda s: "".join(BN[int(c)] if c.isdigit() and c.isascii() else c for c in s)
to_en = lambda s: "".join(str(BN.index(c)) if c in BN else c for c in s)


def num(v):
    """'1986.0' -> '1986'."""
    v = (v or "").strip()
    return v[:-2] if re.fullmatch(r"\d+\.0", v) else v


def year_pair(*vals):
    """Return (english, bangla) from whatever the sheet has (some columns hold the other script)."""
    for v in vals:
        v = num(v)
        if v:
            en = to_en(v)
            return en, to_bn(en)
    return "", ""


def tags(v):
    return [t.strip() for t in re.split(r"[,،]", (v or "").replace("‍", "")) if t.strip().strip(".")]


def date_str(day, month, year):
    day, month, year = num(day), num(month), num(year)
    if day and month and year:
        return f"{int(day):02d}/{int(month):02d}/{year}"
    if month and year:
        return f"{int(month):02d}/{year}"
    return year


def sheet_rows(xlsx, sheet):
    ws = openpyxl.load_workbook(os.path.join(ROOT, xlsx), data_only=True)[sheet]
    rows = list(ws.iter_rows(values_only=True))
    hi = max(range(min(4, len(rows))), key=lambda i: sum(1 for v in rows[i] if v not in (None, "")))
    keys, seen = [], {}
    for h in rows[hi]:
        k = str(h or "").strip() or "col"
        seen[k] = seen.get(k, 0) + 1
        keys.append(k if seen[k] == 1 else f"{k}#{seen[k]}")
    out = []
    for r in rows[hi + 1:]:
        d = {k: str(v).strip() for k, v in zip(keys, r) if v not in (None, "") and str(v).strip()}
        if len([k for k in d if k not in ("Srl", "Serial")]) >= 2:
            out.append(d)
    return out


def folder_files(rel):
    d = os.path.join(ROOT, rel)
    return {f: os.path.join(rel, f).replace(os.sep, "/") for f in sorted(os.listdir(d))
            if f.lower().endswith((".jpg", ".jpeg", ".png"))}


def by_digits(rel):
    """Picture lookup by the number in the name: PS_IMG_4704 / IMG_4704 / DW_IMG_4704 -> the same file."""
    m = {}
    for f, p in folder_files(rel).items():
        n = re.findall(r"\d{3,}", f)
        if n:
            m[n[-1]] = p
    return m


def digits(name):
    n = re.findall(r"\d{3,}", name or "")
    return n[-1] if n else None


entries, missing = [], []


def add(collection, file, upload_as, record):
    entries.append({"collection": collection, "file": file, "uploadAs": upload_as, "record": record})


# ---------------- Drawings ----------------
pics = by_digits("Art/Drawings")
seen = set()
for r in sheet_rows("QC ART.xlsx", "Drawing"):
    n = digits(r.get("Image File Name"))
    if not n or n in seen:
        continue
    seen.add(n)
    if n not in pics:
        missing.append(f"drawing {r.get('Title in English')} ({r.get('Image File Name')}): no picture")
        continue
    y_en, y_bn = year_pair(r.get("Year in English"), r.get("Year in Bangla"))
    add("drawings", pics[n], f"DW_IMG_{n}.jpg", {
        "title": r.get("Title in English", ""), "title_Bangla": r.get("Title in Bangla", ""),
        "year": y_en, "year_Bangla": y_bn,
        "medium": r.get("Media in English", ""), "medium_Bangla": r.get("Media in Bangla", ""),
        "measurement": r.get("Measurement in English", ""), "measurement_Bangla": r.get("Measurement in Bangla", ""),
        "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
    })
unlisted = sorted(set(pics) - seen)
missing.append(f"drawings: {len(unlisted)} pictures in Art/Drawings have no row in QC ART.xlsx: "
               + ", ".join(f"DW_IMG_{n}" for n in unlisted))

# ---------------- Print / layouts ----------------
pics = by_digits("Art/Print")
for r in sheet_rows("QC ART.xlsx", "Print"):
    n = digits(r.get("Image File Name"))
    if n in pics:
        y_en, y_bn = year_pair(r.get("Year in English"), r.get("Year in Bangla"))
        add("prints", pics[n], f"IMG_{n}.jpg", {
            "title": r.get("Title in English", "Untitled"), "title_Bangla": r.get("Title in Bangla", ""),
            "year": y_en, "year_Bangla": y_bn,
            "tags": ["Print"], "tags_Bangla": ["প্রিন্ট"],
        })
pics = by_digits("Art/Layout of Paintings")
for r in sheet_rows("QC ART.xlsx", "Layout of Paintings"):
    n = digits(r.get("Image File Name"))
    if n not in pics:
        missing.append(f"layout IMG_{n}: no picture")
        continue
    add("layouts", pics[n], f"IMG_{n}.jpg", {
        "title": "Untitled", "title_Bangla": "শিরোনামহীন",
        "medium": r.get("Media in English", ""), "medium_Bangla": r.get("Media in Bangla", ""),
        "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
    })

# ---------------- Posters ----------------
pics = by_digits("Graphic Design/Posters")
seen = set()
for r in sheet_rows("QC Graphic Design.xlsx", "Poster"):
    n = digits(r.get("Image File Name"))
    if not n or n in seen:
        continue
    seen.add(n)
    if n not in pics:
        missing.append(f"poster {r.get('Title in Bangla')} ({r.get('Image File Name')}): no picture")
        continue
    y_en, y_bn = year_pair(r.get("Year of Publication in Bangla"), r.get("Year of Publication in English"))
    meas = r.get("Measurement in English", "")
    add("posters", pics[n], f"IMG_{n}.jpg", {
        "title": r.get("Title in Bangla", "") or r.get("Title in English", ""),
        "category": r.get("Catagory", ""), "for_whom": r.get("For Whom in Bangla", ""),
        "year": y_en, "year_Bangla": y_bn,
        "measurement": meas, "measurement_Bangla": to_bn(meas.replace("cm", "সেমি")),
        "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
    })
unlisted = sorted(set(pics) - seen)
if unlisted:
    missing.append(f"posters: {len(unlisted)} pictures have no row: " + ", ".join(f"IMG_{n}" for n in unlisted))

# ---------------- Logos ----------------
pics = by_digits("Graphic Design/Logo")
LOGO_EN = {"নজরুল ইন্সটিটিউট": "Nazrul Institute", "মুক্তিযুদ্ধ স্মৃতি ট্রাস্ট": "Muktijuddha Smriti Trust",
           "ছায়ানট": "Chhayanaut", "গণস্বাস্থ্য কেন্দ্র": "Gonoshasthaya Kendra",
           "ঢাকা বিশ্ববিদ্যালয়": "University of Dhaka"}
for r in sheet_rows("QC Graphic Design.xlsx", "Logo"):
    n = digits(r.get("Image File Name"))
    bn = r.get("Organization/Institution/Event Name (Bangla)", "")
    LOGO = {nfc(k): v for k, v in LOGO_EN.items()}
    if n in pics:
        add("logos", pics[n], f"IMG_{n}.jpg", {
            "title": f"{LOGO[nfc(bn)]} ({bn})" if nfc(bn) in LOGO else bn,
            "tags": tags(r.get("Comments in English")), "tags_Bangla": tags(r.get("col")),
        })

# ---------------- Master heads ----------------
# The sheet numbers (MH1...) don't match the file names; matched by looking at the pictures.
MH_FILE = {"The Daily Prothom Alo": "ProthomAlo_25-11-2021.jpg", "Weekly Ekota": "ekota_logo.jpg",
           "The Daily Jaijaidin": "01_117.jpg"}
files = folder_files("Graphic Design/Master Head & Page make up")
used = set()
for r in sheet_rows("QC Graphic Design.xlsx", "Master Heads & Page Make up"):
    name = r.get("News Paper/Organization/institution Name in English", "")
    f = MH_FILE.get(name)
    if not f:
        missing.append(f"master head {name}: no picture")
        continue
    used.add(f)
    bn = r.get("News Paper/ Organization/institution Name in Bangla", "")
    add("master-heads", files[f], re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") + os.path.splitext(f)[1].lower(), {
        "title": f"{name} ({bn})" if bn else name,
        "editor": r.get("Editor in English", ""),
        "date": date_str(r.get("Day"), r.get("Month"), r.get("Year in English")),
        "link": r.get("Web Link or Details", ""),
        "tags": tags(r.get("Comments in English")), "tags_Bangla": tags(r.get("Comments in Bangla")),
    })
# Pictures in the folder that have no row: the paper's name is in the picture itself.
MH_EXTRA = {
    "1_r1_c1.jpg": ("The Daily Jugantor (যুগান্তর)", "jugantor.jpg", "https://www.jugantor.com/"),
    "2923.jpg": ("The Daily Bhorer Kagoj (ভোরের কাগজ)", "bhorer-kagoj.jpg", "https://www.bhorerkagoj.com/"),
    "3895318533d3df1e0368c33672aa2034.jpg": ("Monthly Uttaradhikar (উত্তরাধিকার)", "uttaradhikar.jpg", ""),
    "Ajkerkagoj1-full.jpeg": ("The Daily Ajker Kagoj (আজকের কাগজ)", "ajker-kagoj.jpeg", ""),
}
for f, (title, up, link) in MH_EXTRA.items():
    if f in files:
        add("master-heads", files[f], up, {"title": title, "link": link})

# ---------------- Calligraphy ----------------
pics = by_digits("Graphic Design/Calligraphy & Typography")
for r in sheet_rows("QC Graphic Design.xlsx", "Calligraphy & Typography"):
    f = r.get("Image File Name", "")
    n = digits(f)
    if f.startswith("IMG_") and n in pics:
        add("calligraphy", pics[n], f"IMG_{n}.jpg", {
            "title": r.get("Title", ""),
            "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
        })
    else:
        missing.append(f"calligraphy {r.get('Title')}: no picture")

# ---------------- Portraits ----------------
# Sheet "P7 <name>" and folder "P3 <name>" are the same picture: match on the text after the P-number.
files = folder_files("Graphic Design/Portraits")
key = lambda s: re.sub(r"\s+", " ", re.sub(r"^P\d+\s*", "", os.path.splitext(s)[0])).strip()
by_key = {key(f): f for f in files}
PORTRAIT_UP = {"Bangabandhu Sheikh Mujibur Rahman": "bangabandhu", "Kamal Lohani": "kamal-lohani",
               "Ila Mitra": "ila-mitra", "Abdul Karim Sahitya Bisharad": "abdul-karim-sahitya-bisharad"}
for r in sheet_rows("QC Graphic Design.xlsx", "Portraits"):
    fn = r.get("Image File Name", "")
    name = r.get("Name in English", "")
    f = (fn + ".jpg") if fn == "P2" else by_key.get(key(fn))
    if not name:
        continue
    if f not in files:
        missing.append(f"portrait {name} ({fn}): no picture")
        continue
    bn = r.get("Name in Bangla", "")
    pnum = re.match(r"P\d+", f).group(0)
    add("portraits", files[f], f"{PORTRAIT_UP.get(name, 'portrait')}-{pnum}.jpg", {
        "title": f"{name} ({bn})" if bn else name,
        "where_used": r.get("Where Used (Bangla)", ""),
        "organization": r.get("Organization/Person/Publisher", ""),
        "author": r.get("Author/Editor", ""),
        "date": date_str("", r.get("Month"), r.get("Year in English")),
        "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
    })

# ---------------- Record sleeves ----------------
files = folder_files("Graphic Design/Record Sleeves & Crest Design")
for r in sheet_rows("QC Graphic Design.xlsx", "Record Sleeves & Crest Design"):
    f = r.get("Image File Name", "") + ".jpg"
    if f not in files:
        missing.append(f"record sleeve {r.get('Title in Bangla')}: no picture")
        continue
    add("crest-designs", files[f], f, {
        "title": r.get("Title in Bangla", ""), "subtitle": r.get("Sub Title", ""),
        "organization": r.get("Organization/Person/Publisher", ""),
        "collector": r.get("Collectors Name or Org in English", ""),
        "date": date_str(r.get("Day"), r.get("Month"), r.get("Year in English")),
        "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
    })

# ---------------- Textiles ----------------
files = folder_files("Graphic Design/Textile & Garments")
for r in sheet_rows("QC Graphic Design.xlsx", "Textile & Garments"):
    f = r.get("Image File Name", "") + ".jpg"
    if f not in files:
        missing.append(f"textile {r.get('Title in Bangla')}: no picture")
        continue
    meas = r.get("Measurement in English", "")
    meas = "" if meas.lower() == "not available" else meas
    add("textiles", files[f], f, {
        "title": r.get("Title in Bangla", ""), "type": r.get("TYPE", ""), "material": r.get("Materia", ""),
        "medium": r.get("Media in English", ""), "measurement": meas,
        "tags": tags(r.get("Tags in English")), "tags_Bangla": tags(r.get("Tags in Bangla")),
    })

# ---------------- Creative photographs ----------------
files = {re.sub(r"\s+", "", os.path.splitext(f)[0]).upper(): p for f, p in folder_files("Creative Photographs").items()}
used = set()
for r in sheet_rows("QC Other categories.xlsx", "Creative Photograph"):
    k = r.get("Image File Name", "").replace(" ", "").upper()
    if k not in files:
        missing.append(f"photograph {r.get('Title in Bangla')} ({k}): no picture")
        continue
    used.add(k)
    add("photographs", files[k], f"{k}.jpg", {"title": r.get("Title in Bangla", "")})
for k in sorted(set(files) - used):
    missing.append(f"photograph {k}: picture has no row")

# ---------------- Tahera Chowdhury ----------------
# The sheet has Bangla only; the English titles/media are plain translations (edit in the admin if needed).
TC_EN = {"স্টিল লাইফ": "Still Life", "বাড়ি": "House", "রেসকোর্সের পাশে": "Beside the Racecourse",
         "ডিগবাজী": "Somersault", "অশ্বারোহী": "Horse Rider"}
MEDIUM_EN = {"জলরং": "Watercolour", "প্যাস্টেল ও চারকোল": "Pastel & Charcoal"}
pics = by_digits("Tahera Chowdhury")
for r in sheet_rows("QC Other categories.xlsx", "Tahera Chowdhury"):
    n = digits(r.get("Image File Name"))
    if n not in pics:
        missing.append(f"Tahera {r.get('Title in Bangla')}: no picture")
        continue
    bn = r.get("Title in Bangla", "")
    y_en, y_bn = year_pair(r.get("Year in Bangla"), r.get("Year in English"))
    mb = r.get("Media in Bangla", "")
    TC = {nfc(k): v for k, v in TC_EN.items()}
    MED = {nfc(k): v for k, v in MEDIUM_EN.items()}
    add("tahera-arts", pics[n], f"IMG_{n}.jpg", {
        "title": TC.get(nfc(bn), bn), "title_Bangla": bn, "type": "paintings",
        "year": y_en, "year_Bangla": y_bn, "medium": MED.get(nfc(mb), ""), "medium_Bangla": mb,
        "tags": [TC.get(nfc(bn), bn), "Tahera Khanam"], "tags_Bangla": [bn, "তাহেরা খানম"],
    })


# ---------------- Writings: poems and rhymes from the Word documents ----------------
def doc_lines(rel):
    return [nfc(p.text.rstrip()) for p in docx.Document(os.path.join(ROOT, rel)).paragraphs]


def split_pieces(lines):
    """Pieces are separated by 'পৃষ্ঠা-N' page markers or '= = =' / '===' lines."""
    pieces, cur = [], []
    for ln in lines:
        s = ln.strip()
        if re.match(r"^পৃষ্ঠা\s*[-—]", s) or re.fullmatch(r"=[ =]*", s):
            pieces.append(cur)
            cur = []
        else:
            cur.append(ln)
    pieces.append(cur)
    out = []
    for p in pieces:
        while p and not p[0].strip():
            p = p[1:]
        while p and not p[-1].strip():
            p = p[:-1]
        if p:
            out.append(p)
    return out


def clean_text(lines):
    text = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


poem_doc = "Writtings by QC/Poems/Poems.docx"
for piece in split_pieces(doc_lines(poem_doc)):
    first = piece[0].strip()
    source = ""
    if first.startswith("(") and first.endswith(")"):
        source = first.strip("()")
        piece = piece[1:]
        while piece and not piece[0].strip():
            piece = piece[1:]
        first = piece[0].strip()
    if first.startswith(nfc("ভ্যানগখের জন্য")) or first.startswith(nfc("অভার্সের ধূসর")):
        continue  # already on the site (the second copy of "for Van Gogh 1" is the same poem)
    if first.startswith("তুষির") or first.endswith(nfc("দুটি ছড়া")):
        body = [l for l in piece[1:] if l.strip() != nfc("কাইয়ুম চৌধুরী")]
        if first.endswith(nfc("দুটি ছড়া")):
            text = clean_text(body)
            parts = re.split(r"\n\s*\d\.\s*\n|^\s*\d\.\s*\n", "\n" + text + "\n")
            parts = [p.strip() for p in parts if p.strip()]
            for i, p in enumerate(parts, 1):
                add("writings-by-qc", None, None, {
                    "title": p.split("\n")[0].strip(), "subtitle": f"{first} — {to_bn(str(i))}",
                    "category": "Juvenile Literature", "publisher": "Unpublished", "text": p,
                })
        else:
            add("writings-by-qc", None, None, {"title": first, "category": "Juvenile Literature",
                                                "publisher": "Unpublished", "text": clean_text(body)})
        continue
    add("writings-by-qc", None, None, {
        "title": first.rstrip("।,;"),  # untitled poem: first line as title
        "category": "Poems", "publisher": source or "Unpublished", "text": clean_text(piece),
    })

for piece in split_pieces(doc_lines("Writtings by QC/Juvenile Literature/Chhora.docx")):
    if re.fullmatch(r"[০-৯\d]+", piece[0].strip()):
        piece = piece[1:]
    add("writings-by-qc", None, None, {
        "title": piece[0].strip().rstrip("।,;?"), "category": "Juvenile Literature",
        "publisher": "Unpublished", "text": clean_text(piece),
    })

# ---------------- Corrections to records already on the site ----------------
fixes = [{
    "collection": "writings-on-qc", "match": {"title": "আঁকার বন্ধু, লেখার বন্ধু", "date": "1/12/2027"},
    "set": {"date": "1/12/2017"},
    "why": "Source document says ০১ ডিসেম্বর ২০১৭ (Prothom Alo); 2027 is a typo.",
}]

json.dump({"entries": entries, "fixes": fixes}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
from collections import Counter
print(f"{len(entries)} entries -> {OUT}")
for k, v in Counter(e["collection"] for e in entries).items():
    print(f"  {k:16} {v}")
print("\nNot included:")
for m in missing:
    print("  -", m)
