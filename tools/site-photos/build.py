#!/usr/bin/env python3
"""Builds the site photos from the customer's originals.

Usage: python3 tools/site-photos/build.py
Needs Pillow. Reads tools/site-photos/source/, writes frontend/src/site/img/.
What is cut out and why is described in README.md next to this file.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source"
OUT = ROOT.parent.parent / "frontend" / "src" / "site" / "img"
QUALITY = 80

# The TV screen on the workshop wall showed a news headline and a stranger's portrait.
TV_SCREEN = [(232, 7), (402, 55), (399, 191), (241, 197)]
TV_OFF = (24, 24, 30)

# Crops as (left, top, right, bottom) in pixels of the original.
PHONE_CROP = (0, 296, 1536, 1152)  # below the logo in other colours
WATCH_CROP = (0, 345, 1536, 1020)  # below another company's logo on the mat
LAPTOP_CROP = (280, 440, 880, 815)  # the hands and the laptop: no face, no compressor label


def load(name: str) -> Image.Image:
    return Image.open(SOURCE / f"lcdmaster-{name}.jpg").convert("RGB")


def save(image: Image.Image, name: str, width: int) -> None:
    if image.width > width:
        height = round(image.height * width / image.width)
        image = image.resize((width, height), Image.Resampling.LANCZOS)
    target = OUT / f"{name}-{image.width}.webp"
    image.save(target, "WEBP", quality=QUALITY, method=6)
    print(f"{target.name}: {image.width}x{image.height}, {target.stat().st_size // 1024} KB")


def workshop() -> Image.Image:
    image = load("workshop")
    ImageDraw.Draw(image).polygon(TV_SCREEN, fill=TV_OFF)
    return image


def main() -> None:
    shop = workshop()
    save(shop, "shop18", 1536)
    save(shop, "shop18", 900)
    save(load("technician-02"), "master", 900)
    gear = load("equipment")
    save(gear, "gear", 1536)
    save(gear, "gear", 900)
    save(load("phone-repair").crop(PHONE_CROP), "fix-phone", 720)
    save(load("watch-repair").crop(WATCH_CROP), "fix-watch", 720)
    save(load("display-repair"), "fix-tablet", 720)
    save(load("technician-01").crop(LAPTOP_CROP), "fix-laptop", 720)


if __name__ == "__main__":
    main()
