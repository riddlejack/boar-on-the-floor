#!/usr/bin/env python3
"""Wrap site/index.html in the host's publish skeleton -> site/preview.html (local viewing only)."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
body = open(os.path.join(ROOT, "site", "index.html"), encoding="utf-8").read()
head = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
        'body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>')
open(os.path.join(ROOT, "site", "preview.html"), "w", encoding="utf-8").write(head + body + "</body></html>")
