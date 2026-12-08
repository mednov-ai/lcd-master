"""Builds the Liquibase migration with the prices of the old site lcd-master.ru.

Usage: python3 generate.py

Reads snapshot/prices.json (scrape.py) and mapping.json, plus the starting catalog of
002-catalog-demo-seed.yaml. Writes:
  - backend/.../changes/014-old-site-prices.yaml (context demo-seed);
  - report.md: what was carried over, what was skipped and why.

Standard library only. The same snapshot always gives the same files.
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
CHANGES = ROOT / "backend/app/src/main/resources/db/changelog/changes"
SEED = CHANGES / "002-catalog-demo-seed.yaml"
OUT = CHANGES / "014-old-site-prices.yaml"
REPORT = HERE / "report.md"

AUTHOR = "lcd-master"
CONTEXT = "demo-seed"
NO_PRICE = ("по запросу", "после диагностики")
FROM = "от"
HIDDEN_SORT = 900

# Same rule as ru.lcdmaster.common.util.slugify: Cyrillic to Latin, "+" to " plus", the rest to dashes.
LATIN = ["a", "b", "v", "g", "d", "e", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p",
         "r", "s", "t", "u", "f", "h", "c", "ch", "sh", "sch", "", "y", "", "e", "yu", "ya"]
CYRILLIC_TO_LATIN = {chr(0x0430 + i): latin for i, latin in enumerate(LATIN)}
CYRILLIC_TO_LATIN["ё"] = "e"


def slugify(text):
    lowered = "".join(CYRILLIC_TO_LATIN.get(c, c) for c in text.lower())
    lowered = lowered.replace("+", " plus")
    return re.sub(r"[^a-z0-9]+", "-", lowered).strip("-")


def parse_price(text):
    """Old site price text -> (rubles or None, "from" mark).

    "4 490 ₽" -> (4490, False); "от 990 ₽" -> (990, True);
    "5 490 ₽ / 7 990 ₽" and "от 1000- 2000 ₽" -> the smallest with "from";
    "по запросу", "После диагностики", empty -> (None, False).
    """
    clean = text.replace(" ", " ").strip()
    lowered = clean.lower()
    if not clean or lowered in NO_PRICE:
        return None, False
    marked = lowered.startswith(FROM)
    if marked:
        clean = clean[len(FROM):]
    numbers = []
    for part in re.split(r"[/\-]", clean):
        digits = re.sub(r"\D", "", part)
        if digits:
            numbers.append(int(digits))
    if not numbers:
        raise ValueError(f"price not understood: {text!r}")
    return min(numbers), marked or len(numbers) > 1


def seed_models():
    """Models of the starting catalog: (brand, type, name, slug), in seed order."""
    pattern = (r"brand where name = '([^']+)'\)\" \} \}, \{ column: \{ name: device_type, value: (\w+) \} \}, "
               r"\{ column: \{ name: name, value: '([^']+)' \} \}, \{ column: \{ name: slug, value: '([^']+)' \} \}")
    return re.findall(pattern, SEED.read_text(encoding="utf-8"))


def seed_services():
    pattern = r"name: device_type, value: (\w+) \} \}, \{ column: \{ name: name, value: '([^']+)' \} \}"
    return re.findall(pattern, SEED.read_text(encoding="utf-8"))


class Catalog:
    """The catalog after the migration: models with their order, where they come from and their prices."""

    def __init__(self, mapping):
        self.mapping = mapping
        self.models = []  # dicts: brand, type, name, slug, sort, new, aliases
        self.by_key = {}
        for brand, kind, name, slug in seed_models():
            self.add(brand, kind, name, slug, None, False)
        for i, phone in enumerate(mapping["iphones"]):
            key = ("Apple", "PHONE", phone["name"])
            aliases = mapping["iphoneAliases"].get(phone["name"], [])
            if key in self.by_key:
                self.by_key[key]["sort"] = i * 10
            else:
                self.add("Apple", "PHONE", phone["name"], slugify("Apple " + phone["name"]), i * 10, True, aliases)
        for page in mapping["pages"]:
            if "model" in page:
                brand, name = page["model"]
                if (brand, page["type"], name) not in self.by_key:
                    self.add(brand, page["type"], name, slugify(f"{brand} {name}"), 0, True)

    def add(self, brand, kind, name, slug, sort, new, aliases=()):
        model = {"brand": brand, "type": kind, "name": name, "slug": slug, "sort": sort, "new": new,
                 "aliases": list(aliases)}
        self.models.append(model)
        self.by_key[(brand, kind, name)] = model

    def targets(self, page):
        """Models that get the prices of an old site page."""
        if page["brandPath"] == "smartfony-iphone":
            for phone in self.mapping["iphones"]:
                if phone["page"] == page["path"].split("/")[-1]:
                    return "PHONE", [self.by_key[("Apple", "PHONE", phone["name"])]]
            return "PHONE", []
        for rule in self.mapping["pages"]:
            if rule["path"] != page["path"]:
                continue
            if "model" in rule:
                brand, name = rule["model"]
                return rule["type"], [self.by_key[(brand, rule["type"], name)]]
            found = [m for m in self.models if m["type"] == rule["type"] and m["brand"] in rule["brands"]
                     and m["name"].startswith(rule.get("namePrefix", ""))]
            return rule["type"], found
        return None, []


def page_prices(page, kind, mapping, skipped):
    """Service -> (rubles, from) of one page; several old lines of one service give the smallest with "from"."""
    lines = {}
    names = mapping["oldNames"][kind]
    for item in page["items"]:
        service = names.get(item["service"])
        if service is None:
            skipped.append((page["path"], item["service"], item["price"], "нет услуги каталога для этого названия"))
            continue
        lines.setdefault(service, []).append(parse_price(item["price"]))
    prices = {}
    for service, found in lines.items():
        priced = [p for p in found if p[0] is not None]
        if not priced:
            continue
        if len(found) == 1:
            prices[service] = priced[0]
        else:
            prices[service] = (min(p[0] for p in priced), True)
    return prices


def build(snapshot, mapping):
    catalog = Catalog(mapping)
    skipped = []
    prices = {}  # slug -> {service: (rub, from)}
    pages = []
    for page in snapshot:
        kind, targets = catalog.targets(page)
        if kind is None:
            skipped.append((page["path"], "*", "", "страницы нет в mapping.json"))
            continue
        found = page_prices(page, kind, mapping, skipped)
        for item in page["items"]:
            service = mapping["oldNames"][kind].get(item["service"])
            if service is not None and service not in found:
                skipped.append((page["path"], item["service"], item["price"], "на старом сайте нет цены"))
        for model in targets:
            prices[model["slug"]] = dict(found)
        pages.append((page["path"], kind, [m["name"] for m in targets], len(found)))
    return catalog, prices, pages, skipped


def q(text):
    return "'" + text.replace("'", "''") + "'"


def computed(sql):
    return '"' + sql.replace('"', '\\"') + '"'


def column(name, kind, value):
    return f"{{ column: {{ name: {name}, {kind}: {value} }} }}"


def insert(table, columns):
    return f"        - insert: {{ tableName: {table}, columns: [ {', '.join(columns)} ] }}"


def update(table, columns, where):
    return f"        - update: {{ tableName: {table}, columns: [ {', '.join(columns)} ], where: {computed(where)} }}"


def uuid_column():
    return column("id", "valueComputed", computed("gen_random_uuid()"))


def changeset(name, comment, lines):
    head = [f"  - changeSet:", f"      id: 014-old-site-{name}", f"      author: {AUTHOR}",
            f"      context: {CONTEXT}", f"      comment: {q(comment)}", f"      changes:"]
    return head + lines


def service_lines(mapping):
    lines = []
    seeded = {(kind, name) for kind, name in seed_services()}
    for kind, renames in mapping["renamed"].items():
        for old, new in renames.items():
            lines.append(update("repair_service", [column("name", "value", q(new))],
                                f"device_type = '{kind}' and name = {q(old)}"))
            seeded.discard((kind, old))
            seeded.add((kind, new))
    for kind, names in mapping["services"].items():
        for i, name in enumerate(names):
            if (kind, name) in seeded:
                lines.append(update("repair_service", [column("sort", "valueNumeric", i * 10)],
                                    f"device_type = '{kind}' and name = {q(name)}"))
            else:
                lines.append(insert("repair_service", [uuid_column(), column("device_type", "value", kind),
                                                       column("name", "value", q(name)),
                                                       column("sort", "valueNumeric", i * 10)]))
    for kind, hidden in mapping["hidden"].items():
        for i, name in enumerate(hidden):
            lines.append(update("repair_service", [column("visible", "valueBoolean", "false"),
                                                   column("sort", "valueNumeric", HIDDEN_SORT + i * 10)],
                                f"device_type = '{kind}' and name = {q(name)}"))
    return lines


def brand_lines(mapping):
    lines = []
    for i, name in enumerate(mapping["newBrands"]):
        lines.append(insert("brand", [uuid_column(), column("name", "value", q(name)),
                                      column("sort", "valueNumeric", 100 + i * 10)]))
    return lines


def model_lines(catalog):
    lines = []
    for m in catalog.models:
        if not m["new"]:
            if m["sort"] is not None:
                lines.append(update("device_model", [column("sort", "valueNumeric", m["sort"])],
                                    f"slug = {q(m['slug'])}"))
            continue
        brand = computed(f"(select id from brand where name = {q(m['brand'])})")
        lines.append(insert("device_model", [uuid_column(), column("brand_id", "valueComputed", brand),
                                             column("device_type", "value", m["type"]),
                                             column("name", "value", q(m["name"])),
                                             column("slug", "value", q(m["slug"])),
                                             column("sort", "valueNumeric", m["sort"])]))
        for alias in m["aliases"]:
            model = computed(f"(select id from device_model where slug = {q(m['slug'])})")
            lines.append(insert("model_alias", [uuid_column(), column("model_id", "valueComputed", model),
                                                column("alias", "value", q(alias))]))
    return lines


def price_lines(catalog, prices, mapping):
    lines = ["        - delete: { tableName: model_price }"]
    for m in catalog.models:
        found = prices.get(m["slug"], {})
        for service in mapping["services"][m["type"]]:
            if service not in found:
                continue
            rub, marked = found[service]
            model = computed(f"(select id from device_model where slug = {q(m['slug'])})")
            svc = computed(f"(select id from repair_service where device_type = '{m['type']}' and name = {q(service)})")
            lines.append(insert("model_price", [uuid_column(), column("model_id", "valueComputed", model),
                                                column("service_id", "valueComputed", svc),
                                                column("price_rub", "valueNumeric", rub),
                                                column("from_price", "valueBoolean", str(marked).lower())]))
    return lines


def migration(catalog, prices, mapping):
    lines = ["databaseChangeLog:"]
    lines += changeset("services", "Services of the old site lcd-master.ru for phones, tablets, laptops and watches "
                       "(tools/old-site-prices, generated: do not edit by hand).", service_lines(mapping))
    lines += changeset("brands", "Laptop brands of the old site.", brand_lines(mapping))
    lines += changeset("models", "Missing iPhones and one model per brand for tablets, laptops and watches.",
                       model_lines(catalog))
    lines += changeset("prices", "All prices replaced by the old site prices; a range or several prices "
                       "give the smallest one with the from mark.", price_lines(catalog, prices, mapping))
    return "\n".join(lines) + "\n"


def rub_text(price):
    rub, marked = price
    text = f"{rub:,}".replace(",", " ") + " ₽"
    return f"от {text}" if marked else text


def report(catalog, prices, pages, skipped, mapping):
    total = sum(len(p) for p in prices.values())
    marked = sum(1 for p in prices.values() for v in p.values() if v[1])
    out = ["# Перенос прайса lcd-master.ru", "",
           "Создано `generate.py` по снимку `snapshot/prices.json`. Руками не править.", "",
           f"- Страниц старого сайта: {len(pages)}.",
           f"- Цен в каталоге: {total}, из них «от»: {marked}.",
           f"- Моделей с ценами: {len(prices)}; без цен: {sum(1 for m in catalog.models if m['slug'] not in prices)}.",
           f"- Строк старого сайта без переноса: {len(skipped)}.", "",
           "## Страницы → модели", "", "| Страница | Тип | Модели | Услуг с ценой |", "|---|---|---|---|"]
    for path, kind, names, count in pages:
        out.append(f"| `{path}` | {kind} | {', '.join(names) or '—'} | {count} |")
    out += ["", "## Модели без цен", ""]
    for m in catalog.models:
        if m["slug"] not in prices:
            out.append(f"- {m['name']} (`{m['slug']}`)")
    out += ["", "Причины: " + "; ".join(f"{k} — {v}" for k, v in mapping["withoutPrices"].items()) + ".",
            "", "## Не перенесено", "", "| Страница | Услуга | Цена | Причина |", "|---|---|---|---|"]
    for path, service, price, reason in skipped:
        out.append(f"| `{path}` | {service} | {price or '—'} | {reason} |")
    out += ["", "## Пример: iPhone 13", ""]
    for service, price in prices.get("apple-iphone-13", {}).items():
        out.append(f"- {service}: {rub_text(price)}")
    return "\n".join(out) + "\n"


def main():
    snapshot = json.loads((HERE / "snapshot/prices.json").read_text(encoding="utf-8"))
    mapping = json.loads((HERE / "mapping.json").read_text(encoding="utf-8"))
    catalog, prices, pages, skipped = build(snapshot, mapping)
    OUT.write_text(migration(catalog, prices, mapping), encoding="utf-8")
    REPORT.write_text(report(catalog, prices, pages, skipped, mapping), encoding="utf-8")
    print(f"{sum(len(p) for p in prices.values())} prices -> {OUT.name}, report -> {REPORT.name}")


if __name__ == "__main__":
    main()
