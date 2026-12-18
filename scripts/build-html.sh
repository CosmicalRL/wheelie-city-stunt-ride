#!/usr/bin/env bash
# Bundles the game into one self-contained HTML file: scripts/build-html.sh <output.html>
set -euo pipefail
out="${1:?output path}"
tmp="$(mktemp -d)"
bun build src/game/standalone.ts --minify --format=iife --target=browser --outfile "$tmp/game.js" >/dev/null
python3 - "$tmp/game.js" "$out" <<'PY'
import sys
js = open(sys.argv[1], encoding="utf-8").read().replace("</script", "<\\/script")
html = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Wheelie Kings</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@500;600;700;800&family=Unbounded:wght@900&display=swap">
<style>html,body{margin:0;height:100%;background:#090b1c;overflow:hidden}</style>
</head>
<body>
<div id="game"></div>
<script>
""" + js + """
</script>
</body>
</html>
"""
open(sys.argv[2], "w", encoding="utf-8").write(html)
PY
