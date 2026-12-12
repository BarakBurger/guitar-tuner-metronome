#!/usr/bin/env python3
"""Insert or replace one language in docs/js/i18n.js from a JSON file on stdin or a path.

Refuses to write a catalogue whose keys do not match English exactly, because a missing key
is invisible at runtime: it falls back to English and looks like a translation nobody did.

    python3 tools/add_language.py es /tmp/es.json
"""
import json, re, sys, pathlib

code, path = sys.argv[1], sys.argv[2]
repo = pathlib.Path(__file__).resolve().parent.parent
f = repo / 'docs/js/i18n.js'
src = f.read_text()

new = json.loads(pathlib.Path(path).read_text())

en_block = src[src.index('export const CATALOGUE = { en: {'):]
en_keys = set(re.findall(r"^\s+'([a-z0-9.]+)':", en_block[:en_block.index('\n}, ') if '\n}, ' in en_block else len(en_block)], re.M))
# simpler and exact: read the keys from the running module is not possible here, so parse the en object
start = src.index("CATALOGUE = { en: {") + len("CATALOGUE = { en: {")
depth, i = 1, start
while depth:
    if src[i] == '{': depth += 1
    elif src[i] == '}': depth -= 1
    i += 1
en_src = src[start:i-1]
en_keys = set(re.findall(r"'([A-Za-z0-9._]+)'\s*:", en_src))

missing = sorted(en_keys - set(new))
extra = sorted(set(new) - en_keys)
if missing or extra:
    print(f'{code}: REFUSED. missing {len(missing)}, extra {len(extra)}')
    if missing: print('  missing:', ', '.join(missing[:12]), '...' if len(missing) > 12 else '')
    if extra: print('  extra:', ', '.join(extra[:12]))
    sys.exit(1)

body = ',\n'.join(f"  {json.dumps(k)}: {json.dumps(new[k], ensure_ascii=False)}" for k in sorted(new))
block = f"}}, {code}: {{\n{body},\n"

# replace an existing block for this code, or add before the final closing of CATALOGUE
pat = re.compile(r"\}, " + re.escape(code) + r": \{.*?(?=\n\}, [a-z]{2}: \{|\n\} \};)", re.S)
if pat.search(src):
    src = pat.sub(block.rstrip('\n'), src, count=1)
else:
    src = src.replace('\n} };', '\n' + block + '} };')
f.write_text(src)
print(f'{code}: {len(new)} keys written')
