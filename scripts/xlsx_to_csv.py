"""Convert the 'Database Design' spreadsheets into CSVs for the /dev/insert* upload pages.

Usage (from the repo root):
    python scripts/xlsx_to_csv.py ["Database Design"] [csv_upload]

Output: one UTF-8 CSV per upload category, grouped by the page that uploads it,
plus a check that every referenced image exists on S3.
"""
import csv
import datetime as dt
import shutil
import sys
import urllib.request
from pathlib import Path

import openpyxl

S3 = "https://sqcf.s3.ap-southeast-1.amazonaws.com"
BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")

ART_COLS = ["Title in English", "Title in Bangla", "Year in English", "Year in Bangla", "Description",
            "Image File Name", "Measurement in English", "Measurement in Bangla", "Media in English",
            "Media in Bangla", "Publication", "Tags in English", "Tags in Bangla"]
TAGS = ["Tags in English", "Tags in Bangla"]

# (xlsx file, [sheets], upload page, dropdown label, output name, S3 folder, columns, required column)
JOBS = [
    ("Arts Tables.xlsx", ["Painting"], "insertArt", "Painting", "paintings", "paintings", ART_COLS, "Image File Name"),
    ("Arts Tables.xlsx", ["Drawing"], "insertArt", "Drawings", "drawings", "drawings", ART_COLS, "Image File Name"),
    ("Arts Tables.xlsx", ["Sketch"], "insertArt", "Sketches", "sketches", "sketches", ART_COLS, "Image File Name"),
    ("Arts Tables.xlsx", ["Layout of Painting"], "insertArt", "Layout of Paintings", "layouts", "layouts", ART_COLS, "Image File Name"),
    ("Arts Tables.xlsx", ["Print"], "insertArt", "Prints", "prints", "prints", ART_COLS, "Image File Name"),
    ("Graphics Table.xlsx", ["Book Cover"], "insertGraphics", "Book Covers", "book_covers", "book_covers",
     ["Title", "Author/Editor", "Publisher", "Publication Date", "Image File Name", "Type (English)", "Type (Bangla)"] + TAGS,
     "Image File Name"),
    ("Graphics Table.xlsx", ["Poster"], "insertGraphics", "Posters", "posters", "posters",
     ["Title", "Image File Name", "Category", "Year in English", "Year in Bangla", "For Whom",
      "Measurement in English", "Measurement in Bangla"] + TAGS, "Image File Name"),
    ("Graphics Table.xlsx", ["Illustrations & Cards"], "insertGraphics", "Illustrations & Cards", "illustration_cards",
     "illustration_cards", ["Title", "Subtitle", "Organization/Person/Publisher", "Year in English", "Year in Bangla",
                            "Image File Name"] + TAGS, "Image File Name"),
    ("Writings By QC Tables.xlsx", ["Poems", "Prose", "Juvenile literature", "Story", "Letters"], "insertWritings",
     "Writings By QC", "writings_by_qc", "writings",
     ["Title", "Subtitle", "Organization/Person/Publisher", "Web Link", "Category", "Date in English", "Date in Bangla",
      "Bangla Text", "Image File Name", "Image Caption"] + TAGS, "Title"),
    ("Writings on QC Table.xlsx", ["Writings on QC"], "insertWritings", "Writings On QC", "writings_on_qc", "writings",
     ["Title", "Subtitle", "Author/Editor", "Organization/Person/Publisher", "Web Link", "Date in English",
      "Date in Bangla", "Bangla Text", "Image File Name", "Image Caption"] + TAGS, "Title"),
]


def text(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    if isinstance(v, dt.datetime):
        return v.strftime("%d/%m/%Y")
    return str(v).strip()


def read_sheet(ws):
    rows = [r for r in ws.iter_rows(values_only=True) if any(c not in (None, "") for c in r)]
    if not rows:
        return []
    header = [str(h).strip() if h is not None else "" for h in rows[0]]
    # Some sheets lost the 'Image Location' header, which shifts every value one column left.
    if "Image Location" not in header and len(rows) > 1 and str(rows[1][1] or "").startswith("http"):
        header.insert(1, "Image Location")
    return [dict(zip(header, r)) for r in rows[1:]]


def english_date(row):
    # Excel turned typed dates like 1/11/2021 into real dates, sometimes with day and month swapped.
    # The Bangla column kept the text exactly as typed, so trust it when the English cell is a date.
    en, bn = row.get("Date in English"), text(row.get("Date in Bangla"))
    if isinstance(en, dt.datetime) and bn:
        return bn.translate(BN_DIGITS)
    return text(en)


def s3_exists(url):
    try:
        urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=15)
        return True
    except Exception:
        return False


def main():
    src = Path(sys.argv[1] if len(sys.argv) > 1 else "Database Design")
    out = Path(sys.argv[2] if len(sys.argv) > 2 else "csv_upload")
    if out.exists():
        shutil.rmtree(out)
    books = {}
    for xlsx, sheets, page, label, name, folder, cols, required in JOBS:
        wb = books.setdefault(xlsx, openpyxl.load_workbook(src / xlsx, read_only=True))
        records = []
        for sheet in sheets:
            for row in read_sheet(wb[sheet]):
                if not text(row.get(required)):
                    continue
                rec = {c: text(row.get(c)) for c in cols}
                if "Date in English" in rec:
                    rec["Date in English"] = english_date(row)
                records.append(rec)
        if not records:
            print(f"SKIP  {name}: no filled rows")
            continue
        missing = [r["Image File Name"] for r in records
                   if r["Image File Name"] and not s3_exists(f"{S3}/{folder}/{r['Image File Name']}")]
        path = out / page / f"{name}.csv"
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=cols)
            w.writeheader()
            w.writerows(records)
        status = "all images found" if not missing else f"MISSING on S3/{folder}: {', '.join(missing)}"
        print(f"OK    {path}  ({len(records)} rows)  page={page} category='{label}'  {status}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
