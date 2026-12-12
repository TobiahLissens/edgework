"""Extract the ISU Scale of Values table from a pdftotext -layout dump.

Usage:
  pdftotext -layout 2786-SinglesPairs-SOV-2026-27.pdf sov.txt
  python3 scripts/extract-sov.py sov.txt > src/data/sov.json

Each code maps to the 11 values of its row: GOE -5 .. -1, base value, GOE +1 .. +5.
Source: ISU Communication No. 2786 (Single & Pair Skating, Scale of Values,
valid as of July 1, 2026, updated as of 8 May 2026).
"""
import json, re, sys

rows = {}
num = r'-?\d+,\d{2}'
pat = re.compile(r'^\s*(\S+)' + (r'\s+(' + num + r')') * 11 + r'\s*$')
for line in open(sys.argv[1], encoding='utf-8'):
    m = pat.match(line)
    if not m:
        continue
    code = m.group(1).replace('А', 'A')  # the PDF uses a Cyrillic A in 3A rows
    rows[code] = [float(v.replace(',', '.')) for v in m.groups()[1:]]

out = {
    'source': 'ISU Communication No. 2786, Scale of Values valid as of July 1, 2026 (updated 8 May 2026)',
    'season': '2026-27',
    'values': rows,
}
json.dump(out, sys.stdout, separators=(',', ':'))
