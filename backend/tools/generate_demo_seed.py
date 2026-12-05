#!/usr/bin/env python3
"""Generates the Liquibase changelog with the initial phone catalog and DEMO prices.

Prices are made up and marked demo=true: the admin replaces them with real ones.
Same formula as demoBase in sketches/site-logo-style.
Run: python3 tools/generate_demo_seed.py > app/src/main/resources/db/changelog/changes/002-catalog-demo-seed.yaml
"""

import json
from pathlib import Path

BRANDS = [
    ("Apple", ["iPhone 17 Pro Max", "iPhone 17 Pro", "iPhone 17", "iPhone 16 Pro Max", "iPhone 16 Pro", "iPhone 16",
               "iPhone 16e", "iPhone 15 Pro Max", "iPhone 15 Pro", "iPhone 15", "iPhone 14 Pro Max", "iPhone 14 Pro",
               "iPhone 14", "iPhone 13 Pro Max", "iPhone 13 Pro", "iPhone 13", "iPhone 12 Pro", "iPhone 12",
               "iPhone 11", "iPhone XR"]),
    ("Samsung", ["Galaxy S25 Ultra", "Galaxy S25", "Galaxy S24 Ultra", "Galaxy S24", "Galaxy S23", "Galaxy A56",
                 "Galaxy A55", "Galaxy A35", "Galaxy A25", "Galaxy A15"]),
    ("Xiaomi", ["Xiaomi 14T", "Xiaomi 14", "Redmi Note 14 Pro", "Redmi Note 14", "Redmi Note 13 Pro", "Redmi Note 13",
                "Redmi 13", "POCO X6 Pro", "POCO X6"]),
    ("Honor", ["Honor 400", "Honor 200", "Honor X9c", "Honor X8b"]),
    ("HUAWEI", ["nova 13", "nova 12", "Pura 70"]),
    ("realme", ["realme 12 Pro", "realme C67", "realme C55"]),
    ("Google", ["Pixel 9", "Pixel 8"]),
    ("OnePlus", ["OnePlus 12", "OnePlus Nord 4"]),
    ("vivo", ["vivo V30", "vivo Y36"]),
    ("Tecno", ["Tecno Camon 30", "Tecno Spark 20"]),
]

# Service names live in demo-services.json (no Russian text in code).
_DATA = json.loads((Path(__file__).parent / "demo-services.json").read_text(encoding="utf-8"))
SERVICES = [(s["name"], s["share"]) for s in _DATA["services"]]

FAVORITES = ["iPhone 13", "iPhone 11", "iPhone 14 Pro", "iPhone 15", "Galaxy A55", "Redmi Note 13"]

ALIASES = {"iPhone XR": ["10R", "Xr"], "Pura 70": ["P70"]}


def demo_base(name: str) -> int:
    h = 0
    for c in name:
        h = (h * 31 + ord(c)) % 997
    return 4000 + h * 20


def slug(brand: str, model: str) -> str:
    import re
    s = f"{brand} {model}".lower().replace("+", " plus")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def q(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def main() -> None:
    out = ["databaseChangeLog:"]

    def change(cid: str, rows: list[str]) -> None:
        out.append("  - changeSet:")
        out.append(f"      id: {cid}")
        out.append("      author: lcd")
        out.append("      context: demo-seed")
        out.append("      changes:")
        out.extend(rows)

    def insert(table: str, cols: list[tuple[str, str, str]]) -> str:
        parts = []
        for name, kind, value in cols:
            parts.append(f"{{ column: {{ name: {name}, {kind}: {value} }} }}")
        return f"        - insert: {{ tableName: {table}, columns: [ {', '.join(parts)} ] }}"

    brand_rows = [insert("brand", [("name", "value", q(b)), ("sort", "valueNumeric", str(i * 10))])
                  for i, (b, _) in enumerate(BRANDS)]
    change("002-demo-brands", brand_rows)

    service_rows = [insert("repair_service", [("device_type", "value", "PHONE"), ("name", "value", q(n)),
                                              ("sort", "valueNumeric", str(i * 10))])
                    for i, (n, _) in enumerate(SERVICES)]
    change("002-demo-services", service_rows)

    model_rows, alias_rows, price_rows = [], [], []
    for brand, models in BRANDS:
        brand_id = f'"(select id from brand where name = {q(brand)})"'
        for i, m in enumerate(models):
            s = slug(brand, m)
            model_rows.append(insert("device_model", [
                ("brand_id", "valueComputed", brand_id), ("device_type", "value", "PHONE"),
                ("name", "value", q(m)), ("slug", "value", q(s)), ("sort", "valueNumeric", str(i * 10))]))
            model_id = f'"(select id from device_model where slug = {q(s)})"'
            for a in ALIASES.get(m, []):
                alias_rows.append(insert("model_alias", [("model_id", "valueComputed", model_id), ("alias", "value", q(a))]))
            base = demo_base(m)
            for sname, k in SERVICES:
                service_id = f'"(select id from repair_service where device_type = \'PHONE\' and name = {q(sname)})"'
                if k is None:
                    price, demo = 0, "false"
                else:
                    price, demo = round(base * k / 50) * 50, "true"
                price_rows.append(insert("model_price", [
                    ("model_id", "valueComputed", model_id), ("service_id", "valueComputed", service_id),
                    ("price_rub", "valueNumeric", str(price)), ("demo", "valueBoolean", demo)]))
    change("002-demo-models", model_rows + alias_rows)
    change("002-demo-prices", price_rows)

    fav_rows = []
    for pos, m in enumerate(FAVORITES):
        fav_rows.append(insert("favorite_model", [
            ("model_id", "valueComputed", f'"(select id from device_model where name = {q(m)})"'),
            ("position", "valueNumeric", str(pos))]))
    change("002-demo-favorites", fav_rows)
    print("\n".join(out))


if __name__ == "__main__":
    main()
