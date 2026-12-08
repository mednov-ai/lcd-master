"""Tests of generate.py: python3 -m unittest test_generate (from this folder)."""
import json
import unittest
from pathlib import Path

import generate

HERE = Path(__file__).parent


class PriceRules(unittest.TestCase):
    def test_plain_price(self):
        self.assertEqual(generate.parse_price("4 490 ₽"), (4490, False))
        self.assertEqual(generate.parse_price("4 490 ₽"), (4490, False))

    def test_from_price(self):
        self.assertEqual(generate.parse_price("от 7 000"), (7000, True))
        self.assertEqual(generate.parse_price("От 990 ₽"), (990, True))
        self.assertEqual(generate.parse_price("от 1 490 ₽"), (1490, True))

    def test_several_prices_give_the_smallest_from(self):
        self.assertEqual(generate.parse_price("5 490 ₽ / 7 990 ₽ / 10 990 ₽"), (5490, True))
        self.assertEqual(generate.parse_price("От 1000- 2000 ₽"), (1000, True))

    def test_no_price(self):
        self.assertEqual(generate.parse_price("После диагностики"), (None, False))
        self.assertEqual(generate.parse_price("по запросу"), (None, False))
        self.assertEqual(generate.parse_price(""), (None, False))

    def test_slug_follows_the_backend_rule(self):
        self.assertEqual(generate.slugify("Asus Ноутбук"), "asus-noutbuk")
        self.assertEqual(generate.slugify("Apple iPhone SE (2020)"), "apple-iphone-se-2020")
        self.assertEqual(generate.slugify("Apple iPhone 8 Plus"), "apple-iphone-8-plus")


class Generation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        snapshot = json.loads((HERE / "snapshot/prices.json").read_text(encoding="utf-8"))
        cls.mapping = json.loads((HERE / "mapping.json").read_text(encoding="utf-8"))
        cls.catalog, cls.prices, cls.pages, cls.skipped = generate.build(snapshot, cls.mapping)
        cls.text = generate.migration(cls.catalog, cls.prices, cls.mapping)

    def test_the_same_snapshot_gives_the_same_migration(self):
        self.assertEqual(self.text, (generate.OUT).read_text(encoding="utf-8"))

    def test_every_old_line_is_carried_over_or_has_a_reason(self):
        unknown = [s for s in self.skipped if s[3] != "на старом сайте нет цены"]
        self.assertEqual(unknown, [])

    def test_iphone_13(self):
        iphone = self.prices["apple-iphone-13"]
        self.assertEqual(iphone["Замена аккумулятора"], (4490, False))
        self.assertEqual(iphone["Замена дисплея"], (5490, True))

    def test_brand_page_prices_every_model_of_the_brand(self):
        self.assertEqual(self.prices["xiaomi-poco-x6"], self.prices["xiaomi-xiaomi-14t"])
        self.assertEqual(self.prices["samsung-galaxy-a55"]["Замена стекла дисплея"][1], True)
        self.assertNotIn("apple-iphone-17-pro-max", self.prices)
        self.assertNotIn("tecno-tecno-camon-30", self.prices)

    def test_generic_models_for_tablets_laptops_and_watches(self):
        self.assertIn("asus-noutbuk", self.prices)
        self.assertIn("apple-ipad", self.prices)
        self.assertEqual(len(self.prices["apple-apple-watch"]), 3)


if __name__ == "__main__":
    unittest.main()
