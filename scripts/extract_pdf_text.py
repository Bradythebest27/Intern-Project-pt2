"""Extract text from a local or HTTPS PDF for manual source auditing.

This utility does not alter seed data. Review extracted values against the visual
table before committing updates because PDF text order can differ from layout.
"""

from __future__ import annotations

import argparse
import io
import re
import sys
import urllib.request
from pathlib import Path

from pypdf import PdfReader


def load_pdf(location: str) -> bytes:
    if location.startswith("https://"):
        request = urllib.request.Request(
            location, headers={"User-Agent": "DRPI source audit/0.1"}
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.read()
    return Path(location).read_bytes()


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf", help="Local path or HTTPS PDF URL")
    parser.add_argument(
        "--match", default="", help="Case-insensitive regex used to select pages"
    )
    args = parser.parse_args()
    if "://" in args.pdf and not args.pdf.startswith("https://"):
        raise SystemExit("Only HTTPS remote sources are accepted")
    reader = PdfReader(io.BytesIO(load_pdf(args.pdf)))
    matcher = re.compile(args.match, re.IGNORECASE) if args.match else None
    for number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        if matcher and not matcher.search(text):
            continue
        print(f"\n===== PAGE {number} =====\n{text}")


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:
        sys.exit(0)
