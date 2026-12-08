"""Takes a snapshot of the repair prices of the old site lcd-master.ru.

Usage: python3 scrape.py            -> writes snapshot/prices.json

Standard library only. The snapshot is kept in the repository: generate.py works from it
and never needs the site. A new snapshot means a new migration, never an edit of 014.
"""
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

BASE = "https://lcd-master.ru/"
CATEGORIES = ["smartfony", "planshety", "noutbuki", "chasy"]
OUT = Path(__file__).parent / "snapshot" / "prices.json"


def get(path):
    request = urllib.request.Request(BASE + path.lstrip("/"), headers={"User-Agent": "Mozilla/5.0"})
    error = None
    for _ in range(3):
        try:
            return urllib.request.urlopen(request, timeout=30).read().decode("utf-8")
        except OSError as e:
            error = e
            time.sleep(1)
    raise error


def text(fragment):
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def links(page, prefix):
    found = []
    for href in re.findall(r'href="([^"]+)"', page):
        href = href.lstrip("/")
        if href.startswith(prefix) and href != prefix.rstrip("/") and href not in found:
            found.append(href)
    return found


def first(pattern, fragment):
    match = re.search(pattern, fragment, re.S)
    return text(match.group(1)) if match else ""


def service_list(page):
    """Model and brand pages: one <li> per service with a title, a price and a note."""
    items = []
    for li in re.findall(r'<li class="ServiceList_item[^"]*">(.*?)</li>', page, re.S):
        items.append({
            "service": first(r'ServiceList_title[^"]*">(.*?)</h3>', li),
            "price": first(r'ServiceList_price[^"]*">(.*?)</p>', li),
            "note": first(r'ServiceList_description[^"]*">(.*?)</span>', li),
        })
    return items


def device_blocks(page):
    """The watch page: a block per device with service rows and no notes."""
    blocks = []
    for block in re.split(r'(?=<div class="DevicesWithServices_deviceBlock)', page)[1:]:
        rows = []
        for row in re.findall(r'DevicesWithServices_serviceRow[^"]*">(.*?)</span>', block, re.S):
            rows.append({
                "service": first(r'serviceTitle[^"]*">(.*?)</h4>', row),
                "price": first(r'servicePrice[^"]*">(.*)$', row),
                "note": "",
            })
        blocks.append((first(r'deviceTitle[^"]*">(.*?)</h3>', block), rows))
    return blocks


def crumbs(page):
    return [text(c) for c in re.findall(r'Breadcrumbs_breadcrumb[^"]*">(.*?)</div>', page, re.S)]


def scrape():
    pages = []
    for category in CATEGORIES:
        root = get(category)
        if "DevicesWithServices_deviceBlock" in root:
            for title, rows in device_blocks(root):
                pages.append({"category": category, "brandPath": category, "path": category,
                              "crumbs": crumbs(root), "title": title, "items": rows})
            continue
        for brand in links(root, category):
            brand_page = get(brand)
            models = links(brand_page, brand + "/")
            if not models and service_list(brand_page):
                models = [brand]
            for path in models:
                page = brand_page if path == brand else get(path)
                pages.append({"category": category, "brandPath": brand, "path": path,
                              "crumbs": crumbs(page),
                              "title": first(r'LayoutModel_title[^"]*">(.*?)</h1>', page),
                              "items": service_list(page)})
                print(category, path, len(pages[-1]["items"]), file=sys.stderr)
    return pages


if __name__ == "__main__":
    data = scrape()
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(data)} pages -> {OUT}", file=sys.stderr)
