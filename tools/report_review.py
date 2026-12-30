"""Local, review-first annual report extraction for Bharat Fundamentals.

No value, period, accounting basis, or unit is inferred from a PDF.
"""
import argparse
import csv
import re
import sys
from decimal import Decimal, InvalidOperation, localcontext
from pathlib import Path

FIELDS = ("revenue", "ebit", "net_profit", "cfo", "capex", "assets",
          "equity", "debt", "cash", "current_assets", "current_liabilities",
          "shares", "fcff")
LABELS = {
    "revenue": r"\brevenue from operations\b|\btotal revenue\b",
    "ebit": r"\b(?:EBIT|earnings before interest and tax|operating profit)\b",
    "net_profit": r"\bprofit (?:after tax|for the (?:year|period))\b|\bnet profit\b",
    "cfo": r"\b(?:net )?cash (?:generated from|from|used in) operating activities\b",
    "capex": r"\bpurchase of property,? plant and equipment\b|\bcapital expenditure\b",
    "assets": r"\btotal assets\b",
    "equity": r"\btotal equity\b|\bequity attributable to\b",
    "debt": r"\btotal borrowings\b|\btotal debt\b",
    "cash": r"\bcash and cash equivalents\b",
    "current_assets": r"\btotal current assets\b",
    "current_liabilities": r"\btotal current liabilities\b",
    "shares": r"\b(?:number of |equity )?shares outstanding\b",
    "fcff": r"\bfree cash flow to (?:the )?firm\b|\bFCFF\b",
}
PATTERNS = {key: re.compile(pattern, re.I) for key, pattern in LABELS.items()}
NUMBER = re.compile(r"(?<![\w.])[+-]?\(?\d[\d,]*(?:\.\d+)?\)?(?![\w.])")
COLUMNS = ("metric", "pdf_file", "pdf_page", "line", "evidence",
           "candidate_numbers", "approved", "year", "basis", "value", "unit",
           "review_note")
MONEY = {"INR_CR": Decimal(1), "INR_LAKH": Decimal("0.01"),
         "INR_MILLION": Decimal("0.1"), "INR_THOUSAND": Decimal("0.0001"),
         "INR": Decimal("0.0000001")}
SHARES = {"SHARES_CR": Decimal(1), "SHARES_LAKH": Decimal("0.01"),
          "SHARES_MILLION": Decimal("0.1"), "SHARES": Decimal("0.0000001")}
NONNEGATIVE = {"revenue", "capex", "assets", "debt", "cash",
               "current_assets", "current_liabilities", "shares"}


def spreadsheet_text(text):
    """Escape untrusted strings that could be executed as CSV formulas."""
    text = str(text)
    return "'" + text if re.match(r"^\s*[=+@\-\t\r]", text) else text


def find_candidates(pages, filename):
    """Yield candidates, not confirmed facts. Page numbers are physical PDF pages."""
    for page, text in pages:
        for line_no, raw_line in enumerate((text or "").splitlines(), 1):
            line = " ".join(raw_line.split())
            hits = NUMBER.findall(line)
            if not hits:
                continue
            for metric, pattern in PATTERNS.items():
                if pattern.search(line):
                    yield {"metric": metric, "pdf_file": spreadsheet_text(filename),
                           "pdf_page": page, "line": line_no,
                           "evidence": spreadsheet_text(line),
                           "candidate_numbers": spreadsheet_text(" | ".join(hits)),
                           "approved": "", "year": "", "basis": "", "value": "",
                           "unit": "", "review_note": ""}


def extract_pdf(path, first=1, last=None):
    from pypdf import PdfReader
    reader = PdfReader(path)
    if reader.is_encrypted:
        raise ValueError("Encrypted PDF: provide an authorized unencrypted local copy.")
    count = len(reader.pages)
    last = count if last is None else last
    if not 1 <= first <= last <= count:
        raise ValueError(f"Page range must be between 1 and {count}.")
    blank = []
    rows = []
    for page in range(first, last + 1):
        text = reader.pages[page - 1].extract_text() or ""
        if not text.strip():
            blank.append(page)
        rows.extend(find_candidates([(page, text)], Path(path).name))
    return rows, blank


def write_csv(path, rows, columns):
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def parse_decimal(text):
    # Review values must be unambiguous: no thousands separators, symbols or parentheses.
    if not re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)", text):
        raise ValueError("Use a plain decimal (e.g. -25.5), no commas, currency or parentheses.")
    value = Decimal(text)
    if not value.is_finite():
        raise ValueError("Value must be finite.")
    return value


def build_reviewed(rows):
    """Only approved rows from one company and one accounting basis become financial inputs."""
    records, seen, bases = {}, set(), set()
    for i, r in enumerate(rows, 2):
        try:
            if str(r.get("approved", "")).strip().lower() != "yes":
                continue
            metric = r["metric"].strip()
            if metric not in FIELDS:
                raise ValueError("Unknown metric")
            year = int(r["year"])
            if not 1900 <= year <= 2200:
                raise ValueError("Invalid fiscal year")
            basis = r["basis"].strip().lower()
            if basis not in ("consolidated", "standalone"):
                raise ValueError("Set basis to consolidated or standalone.")
            bases.add(basis)
            if len(bases) > 1:
                raise ValueError("Do not mix consolidated and standalone data.")
            if (year, metric) in seen:
                raise ValueError("Duplicate approved metric and fiscal year.")
            page = int(r["pdf_page"])
            line = int(r["line"])
            filename, evidence = r["pdf_file"].strip(), r["evidence"].strip()
            note = r["review_note"].strip()
            if page < 1 or line < 1 or not filename or not evidence or not note:
                raise ValueError("PDF/file, positive page/line, evidence and review note are required.")
            value = parse_decimal(r["value"].strip())
            units = SHARES if metric == "shares" else MONEY
            unit = r["unit"].strip().upper()
            if unit not in units:
                raise ValueError("Explicitly select the correct original unit for this metric.")
            with localcontext() as ctx:
                ctx.prec = max(28, len(value.as_tuple().digits) + 14)
                normalized = value * units[unit]
            if metric in NONNEGATIVE and normalized < 0:
                raise ValueError("This input must be non-negative; normalize capex to a positive outflow.")
            if metric == "shares" and normalized == 0:
                raise ValueError("Share count must be positive.")
            record = records.setdefault(year, {"year": year})
            record[metric] = format(normalized, "f")
            record[metric + "_source"] = spreadsheet_text(
                f"{filename}; physical PDF page {page}; extracted line {line}; "
                f"{basis}; reviewed value {r['value']} {unit}; evidence: {evidence}; reviewer note: {note}")
            seen.add((year, metric))
        except (ValueError, KeyError, InvalidOperation) as exc:
            raise ValueError(f"Review CSV row {i}: {exc}") from exc
    if not records:
        raise ValueError("No approved rows. Review candidates and set approved=yes first.")
    return [records[y] for y in sorted(records)]


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="command", required=True)
    scan = sub.add_parser("scan", help="Find candidate lines in a local text-based PDF")
    scan.add_argument("pdf")
    scan.add_argument("output")
    scan.add_argument("--first-page", type=int, default=1)
    scan.add_argument("--last-page", type=int)
    build = sub.add_parser("build", help="Convert explicitly reviewed candidates into dashboard CSV")
    build.add_argument("review")
    build.add_argument("output")
    args = p.parse_args(argv)
    try:
        if Path(args.output).exists():
            raise ValueError("Output already exists; choose a new filename.")
        if args.command == "scan":
            rows, blank = extract_pdf(args.pdf, args.first_page, args.last_page)
            write_csv(args.output, rows, COLUMNS)
            print(f"{len(rows)} candidate lines written. Review every candidate before approval.")
            if blank:
                print(f"No extractable text on pages {', '.join(map(str, blank))}; OCR/manual review required.", file=sys.stderr)
        else:
            with open(args.review, encoding="utf-8-sig", newline="") as f:
                rows = build_reviewed(csv.DictReader(f))
            write_csv(args.output, rows, ("year", *FIELDS, "source", *(k + "_source" for k in FIELDS)))
            print(f"{len(rows)} fiscal years exported. Import the CSV into the dashboard.")
        return 0
    except (ValueError, OSError, ImportError, InvalidOperation) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
