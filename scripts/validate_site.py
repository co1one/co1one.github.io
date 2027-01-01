#!/usr/bin/env python3
"""Static integrity validator for the Chaoyi Xu academic homepage.

Uses only the Python 3 standard library and PyYAML (no mandatory Pillow/ffprobe),
with optional fallback to Pillow/ffprobe when available.

Checks:
  1. _config.yml and index.md front matter parse cleanly with required fields
     and valid local asset references / dimensions.
  2. All _data/*.yml files parse cleanly, contain required fields, have unique
     IDs, balanced BibTeX braces, valid cross-links, existing local files, and
     declared width/height matching actual image & video dimensions.
  3. Self-hosted WOFF2 fonts (assets/fonts/*.woff2) have valid wOF2 headers and
     og-card.png (when present) is a valid 1200x630 PNG.
  4. Built _site/index.html (and _site/assets/css/style.css) has:
     - 0 empty href=""
     - 0 <img> tags missing alt
     - 0 target="_blank" links missing rel="noopener noreferrer"
     - 0 duplicate HTML id attributes
     - 0 broken internal #fragment links
     - 0 missing local file references (HTML attributes, OG meta images, CSS url())
     - Valid JSON-LD structured data blocks
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import struct
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlsplit

import yaml


# ---------------------------------------------------------------------------
# Lightweight pure-Python image & video dimension parsers
# ---------------------------------------------------------------------------

def _parse_png_dimensions(data: bytes) -> tuple[int, int] | None:
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
        return struct.unpack(">II", data[16:24])
    return None


def _parse_gif_dimensions(data: bytes) -> tuple[int, int] | None:
    if len(data) >= 10 and data[:6] in (b"GIF87a", b"GIF89a"):
        return struct.unpack("<HH", data[6:10])
    return None


def _parse_webp_dimensions(data: bytes) -> tuple[int, int] | None:
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return None
    chunk_type = data[12:16]
    if chunk_type == b"VP8 " and len(data) >= 30:
        if data[23:26] == b"\x9d\x01\x2a":
            w, h = struct.unpack("<HH", data[26:30])
            return (w & 0x3FFF, h & 0x3FFF)
    elif chunk_type == b"VP8L" and len(data) >= 25:
        if data[20] == 0x2F:
            bits = struct.unpack("<I", data[21:25])[0]
            w = (bits & 0x3FFF) + 1
            h = ((bits >> 14) & 0x3FFF) + 1
            return (w, h)
    elif chunk_type == b"VP8X" and len(data) >= 30:
        w = int.from_bytes(data[24:27], "little") + 1
        h = int.from_bytes(data[27:30], "little") + 1
        return (w, h)
    return None


def _parse_jpeg_dimensions(path: Path) -> tuple[int, int] | None:
    sof_markers = {
        0xC0, 0xC1, 0xC2, 0xC3,
        0xC5, 0xC6, 0xC7,
        0xC9, 0xCA, 0xCB,
        0xCD, 0xCE, 0xCF,
    }
    with path.open("rb") as f:
        if f.read(2) != b"\xff\xd8":
            return None
        while True:
            byte = f.read(1)
            if not byte:
                return None
            while byte != b"\xff":
                byte = f.read(1)
                if not byte:
                    return None
            while byte == b"\xff":
                byte = f.read(1)
                if not byte:
                    return None
            marker = byte[0]
            if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
                continue
            seg_len_bytes = f.read(2)
            if len(seg_len_bytes) < 2:
                return None
            seg_len = struct.unpack(">H", seg_len_bytes)[0]
            if seg_len < 2:
                return None
            if marker in sof_markers:
                seg = f.read(5)
                if len(seg) < 5:
                    return None
                height, width = struct.unpack(">HH", seg[1:5])
                return (width, height)
            f.seek(seg_len - 2, os.SEEK_CUR)


def get_image_dimensions(path: Path) -> tuple[int, int] | None:
    """Return (width, height) of an image file using pure-Python header parsing."""
    with path.open("rb") as f:
        head = f.read(64)

    for parser in (_parse_png_dimensions, _parse_webp_dimensions, _parse_gif_dimensions):
        dims = parser(head)
        if dims is not None:
            return dims

    if head[:2] == b"\xff\xd8":
        dims = _parse_jpeg_dimensions(path)
        if dims is not None:
            return dims

    # Optional Pillow fallback if installed
    try:
        from PIL import Image  # type: ignore

        with Image.open(path) as im:
            return im.size
    except Exception:
        return None


def _parse_mp4_dimensions(path: Path) -> tuple[int, int] | None:
    """Parse video track display dimensions from ISO BMFF (MP4) boxes."""
    container_boxes = {b"moov", b"trak", b"mdia", b"minf", b"stbl"}
    visual_entries = {b"avc1", b"avc3", b"hev1", b"hvc1", b"vp09", b"av01", b"mp4v"}
    tkhd_dims: tuple[int, int] | None = None
    stsd_dims: tuple[int, int] | None = None

    with path.open("rb") as f:
        file_size = path.stat().st_size

        def walk(start: int, end: int) -> None:
            nonlocal tkhd_dims, stsd_dims
            pos = start
            while pos + 8 <= end:
                f.seek(pos)
                header = f.read(8)
                if len(header) < 8:
                    break
                size, box_type = struct.unpack(">I4s", header)
                header_len = 8
                if size == 1:
                    ext = f.read(8)
                    if len(ext) < 8:
                        break
                    size = struct.unpack(">Q", ext)[0]
                    header_len = 16
                elif size == 0:
                    size = end - pos
                if size < header_len or pos + size > end:
                    break

                payload_start = pos + header_len
                payload_end = pos + size

                if box_type in container_boxes:
                    walk(payload_start, payload_end)
                elif box_type == b"tkhd" and size - header_len >= 84:
                    f.seek(payload_end - 8)
                    w_fp, h_fp = struct.unpack(">II", f.read(8))
                    w = int(round(w_fp / 65536.0))
                    h = int(round(h_fp / 65536.0))
                    if w > 0 and h > 0 and tkhd_dims is None:
                        tkhd_dims = (w, h)
                elif box_type == b"stsd" and size - header_len >= 16:
                    f.seek(payload_start + 8)
                    entry_hdr = f.read(8)
                    if len(entry_hdr) == 8:
                        entry_size, entry_type = struct.unpack(">I4s", entry_hdr)
                        if entry_type in visual_entries and entry_size >= 36:
                            f.seek(payload_start + 8 + 8 + 24)
                            wh = f.read(4)
                            if len(wh) == 4:
                                w, h = struct.unpack(">HH", wh)
                                if w > 0 and h > 0 and stsd_dims is None:
                                    stsd_dims = (w, h)

                pos += size

        walk(0, file_size)

    return stsd_dims or tkhd_dims


def _read_ebml_id(buf: bytes, pos: int) -> tuple[int, int] | None:
    if pos >= len(buf):
        return None
    first = buf[pos]
    if first == 0:
        return None
    mask = 0x80
    length = 1
    while length <= 4 and not (first & mask):
        mask >>= 1
        length += 1
    if length > 4 or pos + length > len(buf):
        return None
    val = int.from_bytes(buf[pos : pos + length], "big")
    return val, pos + length


def _read_ebml_size(buf: bytes, pos: int) -> tuple[int, int] | None:
    if pos >= len(buf):
        return None
    first = buf[pos]
    if first == 0:
        return None
    mask = 0x80
    length = 1
    while length <= 8 and not (first & mask):
        mask >>= 1
        length += 1
    if length > 8 or pos + length > len(buf):
        return None
    val = first & (mask - 1)
    for i in range(1, length):
        val = (val << 8) | buf[pos + i]
    # All-ones VINT means unknown length
    if val == (1 << (7 * length)) - 1:
        return -1, pos + length
    return val, pos + length


def _parse_webm_dimensions(path: Path) -> tuple[int, int] | None:
    """Parse PixelWidth/PixelHeight from WebM/Matroska EBML Tracks header."""
    # Read initial 256 KB (Tracks header is always near the start for web-optimized WebM)
    with path.open("rb") as f:
        buf = f.read(262144)

    if len(buf) < 4 or buf[:4] != b"\x1a\x45\xdf\xa3":
        return None

    masters = {
        0x18538067,  # Segment
        0x1654AE6B,  # Tracks
        0xAE,        # TrackEntry
        0xE0,        # Video
    }
    width: int | None = None
    height: int | None = None

    def scan(start: int, end: int) -> None:
        nonlocal width, height
        pos = start
        while pos < end and (width is None or height is None):
            id_res = _read_ebml_id(buf, pos)
            if id_res is None:
                break
            elem_id, pos = id_res
            sz_res = _read_ebml_size(buf, pos)
            if sz_res is None:
                break
            elem_size, pos = sz_res
            elem_end = end if elem_size < 0 else min(end, pos + elem_size)

            if elem_id in masters:
                scan(pos, elem_end)
            elif elem_id == 0xB0 and 1 <= (elem_end - pos) <= 8:
                width = int.from_bytes(buf[pos:elem_end], "big")
            elif elem_id == 0xBA and 1 <= (elem_end - pos) <= 8:
                height = int.from_bytes(buf[pos:elem_end], "big")

            if elem_size < 0:
                break
            pos = elem_end

    scan(0, len(buf))
    if width and height:
        return (width, height)
    return None


def get_video_dimensions(path: Path) -> tuple[int, int] | None:
    """Return (width, height) of an MP4 or WebM video."""
    suffix = path.suffix.lower()
    if suffix == ".mp4":
        dims = _parse_mp4_dimensions(path)
        if dims is not None:
            return dims
    elif suffix == ".webm":
        dims = _parse_webm_dimensions(path)
        if dims is not None:
            return dims

    # Optional ffprobe fallback if available on PATH
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        try:
            proc = subprocess.run(
                [
                    ffprobe,
                    "-v", "error",
                    "-select_streams", "v:0",
                    "-show_entries", "stream=width,height",
                    "-of", "csv=s=x:p=0",
                    str(path),
                ],
                capture_output=True,
                text=True,
                timeout=10,
                check=False,
            )
            out = proc.stdout.strip().splitlines()
            if proc.returncode == 0 and out and "x" in out[0]:
                w_s, h_s = out[0].split("x", 1)
                return (int(w_s), int(h_s))
        except Exception:
            pass
    return None


# ---------------------------------------------------------------------------
# Validator helpers
# ---------------------------------------------------------------------------

def is_external_or_special_url(url: str) -> bool:
    u = url.strip()
    if not u:
        return False
    lower = u.lower()
    if lower.startswith(("http://", "https://", "//", "mailto:", "tel:", "data:", "javascript:")):
        return True
    if u.startswith("#"):
        return True
    return False


def resolve_local_path(root: Path, rel: str, baseurl: str = "") -> Path:
    """Resolve a site-relative asset path (e.g. '/assets/img/foo.webp') under root."""
    parsed = urlsplit(rel.strip())
    path_str = unquote(parsed.path)
    if baseurl:
        b = baseurl.rstrip("/")
        if b and path_str.startswith(b + "/"):
            path_str = path_str[len(b):]
    path_str = path_str.lstrip("/")
    if path_str.startswith("./"):
        path_str = path_str[2:]
    return root / path_str


def check_balanced_braces(text: str) -> bool:
    depth = 0
    escaped = False
    for ch in text:
        if escaped:
            escaped = False
            continue
        if ch == "\\":
            escaped = True
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0:
                return False
    return depth == 0


class SiteValidator:
    def __init__(self, root: Path, site_dir: Path) -> None:
        self.root = root
        self.site_dir = site_dir
        self.errors: list[str] = []
        self.warnings: list[str] = []
        self.stats: dict[str, int] = {
            "yaml_files": 0,
            "media_checked": 0,
            "fonts_checked": 0,
            "html_links": 0,
            "html_images": 0,
            "html_ids": 0,
        }
        self.site_url = ""
        self.baseurl = ""

    def error(self, msg: str) -> None:
        self.errors.append(msg)

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)

    def _load_yaml(self, path: Path) -> Any:
        try:
            with path.open("r", encoding="utf-8") as f:
                data = yaml.safe_load(f)
            self.stats["yaml_files"] += 1
            return data
        except Exception as exc:
            self.error(f"YAML parse error in {path.relative_to(self.root)}: {exc}")
            return None

    def _check_positive_int(self, val: Any, ctx: str) -> int | None:
        if isinstance(val, bool) or not isinstance(val, int) or val <= 0:
            self.error(f"{ctx}: expected positive integer, got {val!r}")
            return None
        return val

    def _check_non_empty_str(self, val: Any, ctx: str) -> str | None:
        if not isinstance(val, str) or not val.strip():
            self.error(f"{ctx}: missing or empty string")
            return None
        return val.strip()

    def _check_image_file(
        self,
        rel_path: str,
        ctx: str,
        declared_w: int | None = None,
        declared_h: int | None = None,
    ) -> None:
        if is_external_or_special_url(rel_path):
            return
        full = resolve_local_path(self.root, rel_path)
        if not full.is_file():
            self.error(f"{ctx}: referenced image does not exist: {rel_path}")
            return
        self.stats["media_checked"] += 1
        if declared_w is not None and declared_h is not None:
            actual = get_image_dimensions(full)
            if actual is None:
                self.error(f"{ctx}: could not determine image dimensions for {rel_path}")
            elif actual != (declared_w, declared_h):
                self.error(
                    f"{ctx}: declared dimensions {declared_w}x{declared_h} do not match "
                    f"actual {actual[0]}x{actual[1]} for {rel_path}"
                )

    def _check_video_file(
        self,
        rel_path: str,
        ctx: str,
        declared_w: int | None = None,
        declared_h: int | None = None,
    ) -> None:
        if is_external_or_special_url(rel_path):
            return
        full = resolve_local_path(self.root, rel_path)
        if not full.is_file():
            self.error(f"{ctx}: referenced video does not exist: {rel_path}")
            return
        self.stats["media_checked"] += 1
        if declared_w is not None and declared_h is not None:
            actual = get_video_dimensions(full)
            if actual is None:
                self.error(f"{ctx}: could not determine video dimensions for {rel_path}")
            elif actual != (declared_w, declared_h):
                self.error(
                    f"{ctx}: declared dimensions {declared_w}x{declared_h} do not match "
                    f"actual {actual[0]}x{actual[1]} for {rel_path}"
                )

    def _check_local_file(self, rel_path: str, ctx: str) -> None:
        if not rel_path or is_external_or_special_url(rel_path):
            return
        full = resolve_local_path(self.root, rel_path)
        if not full.is_file():
            self.error(f"{ctx}: referenced local file does not exist: {rel_path}")

    # ------------------------------------------------------------------
    # Suite 1: _config.yml and index.md front matter
    # ------------------------------------------------------------------
    def validate_config_and_index(self) -> None:
        cfg_path = self.root / "_config.yml"
        if not cfg_path.is_file():
            self.error("_config.yml is missing")
            return
        cfg = self._load_yaml(cfg_path)
        if not isinstance(cfg, dict):
            self.error("_config.yml must be a YAML mapping")
            return

        for key in ("title", "url", "description", "avatar", "lang"):
            self._check_non_empty_str(cfg.get(key), f"_config.yml.{key}")

        self.site_url = str(cfg.get("url") or "").rstrip("/")
        self.baseurl = str(cfg.get("baseurl") or "").rstrip("/")

        avatar = cfg.get("avatar")
        if isinstance(avatar, str) and avatar.strip():
            aw = cfg.get("avatar_width")
            ah = cfg.get("avatar_height")
            if aw is not None or ah is not None:
                aw = self._check_positive_int(aw, "_config.yml.avatar_width")
                ah = self._check_positive_int(ah, "_config.yml.avatar_height")
            self._check_image_file(avatar, "_config.yml.avatar", aw, ah)

        wechat_qr = cfg.get("wechat_qr")
        if isinstance(wechat_qr, str) and wechat_qr.strip():
            qw = cfg.get("wechat_qr_width")
            qh = cfg.get("wechat_qr_height")
            if qw is not None or qh is not None:
                qw = self._check_positive_int(qw, "_config.yml.wechat_qr_width")
                qh = self._check_positive_int(qh, "_config.yml.wechat_qr_height")
            self._check_image_file(wechat_qr, "_config.yml.wechat_qr", qw, qh)

        for key in ("favicon", "favicon_ico", "apple_touch_icon", "cv_link"):
            val = cfg.get(key)
            if isinstance(val, str) and val.strip():
                self._check_local_file(val, f"_config.yml.{key}")

        # Validate index.md front matter
        index_md = self.root / "index.md"
        if not index_md.is_file():
            self.error("index.md is missing")
            return
        text = index_md.read_text(encoding="utf-8")
        fm_match = re.match(r"^---\s*\n(.*?)\n---\s*\n", text, re.DOTALL)
        if not fm_match:
            self.error("index.md is missing valid YAML front matter")
            return
        try:
            fm = yaml.safe_load(fm_match.group(1))
        except Exception as exc:
            self.error(f"index.md front matter YAML parse error: {exc}")
            return
        if not isinstance(fm, dict):
            self.error("index.md front matter must be a mapping")
            return
        for key in ("layout", "title"):
            self._check_non_empty_str(fm.get(key), f"index.md.{key}")
        fm_img = fm.get("image")
        if isinstance(fm_img, str) and fm_img.strip():
            self._check_image_file(fm_img, "index.md.image")

    # ------------------------------------------------------------------
    # Suite 2: _data/*.yml
    # ------------------------------------------------------------------
    def validate_data_files(self) -> None:
        data_dir = self.root / "_data"
        if not data_dir.is_dir():
            self.error("_data directory is missing")
            return

        # Ensure every YAML file in _data/ parses cleanly
        known = {"publications.yml", "projects.yml", "experience.yml", "life_photos.yml"}
        for yml_path in sorted(data_dir.glob("*.yml")) + sorted(data_dir.glob("*.yaml")):
            if yml_path.name not in known:
                self._load_yaml(yml_path)

        pub_ids, pub_related_projs = self._validate_publications(data_dir / "publications.yml")
        proj_ids, proj_related_pubs = self._validate_projects(data_dir / "projects.yml")

        # Cross-link integrity
        for pub_id, target_proj in pub_related_projs:
            if target_proj not in proj_ids:
                self.error(
                    f"_data/publications.yml[{pub_id}].related_project references "
                    f"unknown project id {target_proj!r}"
                )
        for proj_id, target_pub in proj_related_pubs:
            if target_pub not in pub_ids:
                self.error(
                    f"_data/projects.yml[{proj_id}].related_pub references "
                    f"unknown publication id {target_pub!r}"
                )

        self._validate_experience(data_dir / "experience.yml")
        self._validate_life_photos(data_dir / "life_photos.yml")

    def _validate_publications(self, path: Path) -> tuple[set[str], list[tuple[str, str]]]:
        ids: set[str] = set()
        related_projs: list[tuple[str, str]] = []
        if not path.is_file():
            self.error("_data/publications.yml is missing")
            return ids, related_projs
        data = self._load_yaml(path)
        if not isinstance(data, dict) or not isinstance(data.get("main"), list) or not data["main"]:
            self.error("_data/publications.yml must contain a non-empty 'main' list")
            return ids, related_projs

        for idx, entry in enumerate(data["main"]):
            ctx = f"_data/publications.yml[main][{idx}]"
            if not isinstance(entry, dict):
                self.error(f"{ctx}: entry must be a mapping")
                continue

            entry_id = self._check_non_empty_str(entry.get("id"), f"{ctx}.id")
            if entry_id:
                ctx = f"_data/publications.yml[{entry_id}]"
                if entry_id in ids:
                    self.error(f"{ctx}: duplicate publication id {entry_id!r}")
                ids.add(entry_id)

            for field in ("title", "authors", "conference_short"):
                self._check_non_empty_str(entry.get(field), f"{ctx}.{field}")

            year = entry.get("year")
            if isinstance(year, bool) or not isinstance(year, int) or not (1990 <= year <= 2100):
                self.error(f"{ctx}.year: expected integer year (1990-2100), got {year!r}")

            topics = entry.get("topics")
            if not isinstance(topics, list) or not topics or not all(isinstance(t, str) and t.strip() for t in topics):
                self.error(f"{ctx}.topics: expected non-empty list of strings")

            media_type = entry.get("media_type", "image")
            if media_type not in ("image", "video"):
                self.error(f"{ctx}.media_type: must be 'image' or 'video', got {media_type!r}")

            w = self._check_positive_int(entry.get("width"), f"{ctx}.width")
            h = self._check_positive_int(entry.get("height"), f"{ctx}.height")

            img = self._check_non_empty_str(entry.get("image"), f"{ctx}.image")
            if img:
                self._check_image_file(img, f"{ctx}.image", w, h)

            if media_type == "video":
                mp4 = entry.get("video_mp4")
                webm = entry.get("video_webm")
                if not mp4 and not webm:
                    self.error(f"{ctx}: media_type='video' requires video_mp4 and/or video_webm")
                if isinstance(mp4, str) and mp4.strip():
                    self._check_video_file(mp4, f"{ctx}.video_mp4", w, h)
                if isinstance(webm, str) and webm.strip():
                    self._check_video_file(webm, f"{ctx}.video_webm", w, h)

            for link_key in ("pdf", "page", "code"):
                val = entry.get(link_key)
                if isinstance(val, str) and val.strip():
                    self._check_local_file(val, f"{ctx}.{link_key}")

            bib = entry.get("bibtex")
            if bib is not None:
                if not isinstance(bib, str) or not bib.strip():
                    self.error(f"{ctx}.bibtex: must be a non-empty string when present")
                else:
                    if not bib.lstrip().startswith("@"):
                        self.error(f"{ctx}.bibtex: expected BibTeX entry starting with '@'")
                    if not check_balanced_braces(bib):
                        self.error(f"{ctx}.bibtex: unbalanced curly braces")

            rel_proj = entry.get("related_project")
            if isinstance(rel_proj, str) and rel_proj.strip() and entry_id:
                related_projs.append((entry_id, rel_proj.strip()))

        return ids, related_projs

    def _validate_projects(self, path: Path) -> tuple[set[str], list[tuple[str, str]]]:
        ids: set[str] = set()
        related_pubs: list[tuple[str, str]] = []
        if not path.is_file():
            self.error("_data/projects.yml is missing")
            return ids, related_pubs
        data = self._load_yaml(path)
        if not isinstance(data, dict) or not isinstance(data.get("main"), list) or not data["main"]:
            self.error("_data/projects.yml must contain a non-empty 'main' list")
            return ids, related_pubs

        for idx, entry in enumerate(data["main"]):
            ctx = f"_data/projects.yml[main][{idx}]"
            if not isinstance(entry, dict):
                self.error(f"{ctx}: entry must be a mapping")
                continue

            entry_id = self._check_non_empty_str(entry.get("id"), f"{ctx}.id")
            if entry_id:
                ctx = f"_data/projects.yml[{entry_id}]"
                if entry_id in ids:
                    self.error(f"{ctx}: duplicate project id {entry_id!r}")
                ids.add(entry_id)

            for field in ("title", "category", "overview"):
                self._check_non_empty_str(entry.get(field), f"{ctx}.{field}")

            year = entry.get("year")
            if isinstance(year, bool) or not isinstance(year, int) or not (1990 <= year <= 2100):
                self.error(f"{ctx}.year: expected integer year (1990-2100), got {year!r}")

            media_type = entry.get("media_type", "image")
            if media_type not in ("image", "video"):
                self.error(f"{ctx}.media_type: must be 'image' or 'video', got {media_type!r}")

            w = self._check_positive_int(entry.get("width"), f"{ctx}.width")
            h = self._check_positive_int(entry.get("height"), f"{ctx}.height")

            img = self._check_non_empty_str(entry.get("image"), f"{ctx}.image")
            if img:
                self._check_image_file(img, f"{ctx}.image", w, h)

            if media_type == "video":
                mp4 = entry.get("video_mp4")
                webm = entry.get("video_webm")
                if not mp4 and not webm:
                    self.error(f"{ctx}: media_type='video' requires video_mp4 and/or video_webm")
                if isinstance(mp4, str) and mp4.strip():
                    self._check_video_file(mp4, f"{ctx}.video_mp4", w, h)
                if isinstance(webm, str) and webm.strip():
                    self._check_video_file(webm, f"{ctx}.video_webm", w, h)

            for link_key in ("pdf", "problem_pdf", "patent", "website", "code", "video_url"):
                val = entry.get(link_key)
                if isinstance(val, str) and val.strip():
                    self._check_local_file(val, f"{ctx}.{link_key}")

            rel_pub = entry.get("related_pub")
            if isinstance(rel_pub, str) and rel_pub.strip() and entry_id:
                related_pubs.append((entry_id, rel_pub.strip()))

        return ids, related_pubs

    def _validate_experience(self, path: Path) -> None:
        if not path.is_file():
            self.error("_data/experience.yml is missing")
            return
        data = self._load_yaml(path)
        items = data.get("main") if isinstance(data, dict) else data
        if not isinstance(items, list) or not items:
            self.error("_data/experience.yml must contain a non-empty list (under 'main' or root)")
            return

        for idx, entry in enumerate(items):
            ctx = f"_data/experience.yml[{idx}]"
            if not isinstance(entry, dict):
                self.error(f"{ctx}: entry must be a mapping")
                continue
            org = self._check_non_empty_str(entry.get("org"), f"{ctx}.org")
            if org:
                ctx = f"_data/experience.yml[{idx}:{org}]"
            self._check_non_empty_str(entry.get("period"), f"{ctx}.period")
            logo = self._check_non_empty_str(entry.get("logo"), f"{ctx}.logo")
            lw = self._check_positive_int(entry.get("logo_width"), f"{ctx}.logo_width")
            lh = self._check_positive_int(entry.get("logo_height"), f"{ctx}.logo_height")
            if logo:
                self._check_image_file(logo, f"{ctx}.logo", lw, lh)

    def _validate_life_photos(self, path: Path) -> None:
        if not path.is_file():
            self.error("_data/life_photos.yml is missing")
            return
        data = self._load_yaml(path)
        if not isinstance(data, list) or not data:
            self.error("_data/life_photos.yml must contain a non-empty list")
            return

        for idx, entry in enumerate(data):
            ctx = f"_data/life_photos.yml[{idx}]"
            if not isinstance(entry, dict):
                self.error(f"{ctx}: entry must be a mapping")
                continue
            self._check_non_empty_str(entry.get("date"), f"{ctx}.date")
            self._check_non_empty_str(entry.get("description"), f"{ctx}.description")
            img = self._check_non_empty_str(entry.get("image"), f"{ctx}.image")
            w = self._check_positive_int(entry.get("width"), f"{ctx}.width")
            h = self._check_positive_int(entry.get("height"), f"{ctx}.height")
            if img:
                self._check_image_file(img, f"{ctx}.image", w, h)

    # ------------------------------------------------------------------
    # Suite 3: Self-hosted fonts & OG social card
    # ------------------------------------------------------------------
    REQUIRED_FONT_GLYPHS = (
        (0x2020, "†"),
        (0x00B7, "·"),
        (0x2013, "–"),
        (0x00F6, "ö"),
    )

    def validate_static_assets(self) -> None:
        fonts_dir = self.root / "assets" / "fonts"
        if fonts_dir.is_dir():
            woff2_files = sorted(fonts_dir.glob("*.woff2"))
            if not woff2_files:
                self.warn("assets/fonts/ exists but contains no .woff2 files")

            ttfont_cls = None
            try:
                from fontTools.ttLib import TTFont  # type: ignore

                ttfont_cls = TTFont
            except Exception:
                self.warn("fontTools/brotli not available; skipping WOFF2 glyph coverage checks")

            for wf in woff2_files:
                self.stats["fonts_checked"] += 1
                header = wf.read_bytes()[:4]
                if header != b"wOF2":
                    self.error(
                        f"assets/fonts/{wf.name}: invalid WOFF2 binary header {header!r} "
                        "(expected b'wOF2')"
                    )
                    continue

                if ttfont_cls is not None and wf.name.startswith(("crimson-pro-", "inter-", "ubuntu-mono-")):
                    try:
                        font = ttfont_cls(str(wf))
                        cmap = font.getBestCmap() or {}
                        font.close()
                    except Exception as exc:
                        self.error(f"assets/fonts/{wf.name}: failed to parse WOFF2 cmap: {exc}")
                        continue

                    missing = [
                        f"{ch} (U+{cp:04X})"
                        for cp, ch in self.REQUIRED_FONT_GLYPHS
                        if cp not in cmap
                    ]
                    if missing:
                        self.error(
                            f"assets/fonts/{wf.name}: missing required glyph(s): {', '.join(missing)}"
                        )

        og_card = self.root / "assets" / "img" / "info" / "og-card.png"
        if og_card.is_file():
            self.stats["media_checked"] += 1
            dims = get_image_dimensions(og_card)
            if dims != (1200, 630):
                self.error(
                    f"assets/img/info/og-card.png: expected 1200x630 PNG, got {dims}"
                )

    # ------------------------------------------------------------------
    # Suite 4: Built _site/index.html & CSS validation
    # ------------------------------------------------------------------
    def validate_built_site(self, require_site: bool) -> None:
        index_html = self.site_dir / "index.html"
        if not index_html.is_file():
            msg = f"Built HTML not found at {index_html} (run `bundle exec jekyll build --safe` first)"
            if require_site:
                self.error(msg)
            else:
                self.warn(f"Skipping built-site HTML checks: {msg}")
            return

        html_text = index_html.read_text(encoding="utf-8")
        parser = _SiteHTMLInspector(self, index_html)
        parser.feed(html_text)
        parser.close()
        parser.finalize()

        # Also validate local url(...) references inside compiled CSS
        css_path = self.site_dir / "assets" / "css" / "style.css"
        if css_path.is_file():
            css_text = css_path.read_text(encoding="utf-8")
            for match in re.finditer(r"url\(\s*(['\"]?)([^)'\"]+)\1\s*\)", css_text):
                raw_url = match.group(2).strip()
                if not raw_url or is_external_or_special_url(raw_url):
                    continue
                if raw_url.startswith("/"):
                    target = resolve_local_path(self.site_dir, raw_url, self.baseurl)
                else:
                    clean_rel = unquote(urlsplit(raw_url).path)
                    target = (css_path.parent / clean_rel).resolve()
                if not target.is_file():
                    self.error(
                        f"_site/assets/css/style.css: broken CSS url({raw_url!r}) -> missing {target}"
                    )


class _SiteHTMLInspector(HTMLParser):
    LOCAL_ATTRS = {
        "a": ("href",),
        "link": ("href",),
        "area": ("href",),
        "img": ("src",),
        "script": ("src",),
        "source": ("src", "data-src"),
        "video": ("src", "poster", "data-poster"),
        "audio": ("src",),
        "iframe": ("src",),
    }
    DATA_LOCAL_ATTRS = (
        "data-lightbox-src",
        "data-gallery-src",
        "data-wechat-src",
        "data-lightbox-video-mp4",
        "data-lightbox-video-webm",
        "data-lightbox-poster",
    )

    def __init__(self, validator: SiteValidator, html_path: Path) -> None:
        super().__init__(convert_charrefs=True)
        self.v = validator
        self.html_path = html_path
        self.seen_ids: dict[str, int] = {}
        self.fragment_refs: list[tuple[str, int]] = []
        self._in_jsonld = False
        self._jsonld_buf: list[str] = []
        self._jsonld_line = 0
        self._in_lazy_video = False
        self._lazy_video_sources = 0
        self._lazy_video_line = 0

    def _check_site_file(self, url: str, ctx: str) -> None:
        u = url.strip()
        if not u:
            return
        if u.startswith("#"):
            frag = u[1:]
            if frag:
                self.fragment_refs.append((frag, self.getpos()[0]))
            return
        if is_external_or_special_url(u):
            # If meta/link points to our own site_url, verify the file exists in _site
            if self.v.site_url and u.startswith(self.v.site_url + "/"):
                rel = u[len(self.v.site_url):]
                parsed_path = unquote(urlsplit(rel).path)
                if parsed_path and not parsed_path.endswith("/"):
                    target = resolve_local_path(self.v.site_dir, rel, self.v.baseurl)
                    if not target.exists():
                        self.v.error(f"{ctx}: missing local target for site URL {u!r}")
            return

        target = resolve_local_path(self.v.site_dir, u, self.v.baseurl)
        if not target.exists():
            self.v.error(f"{ctx}: missing local file reference {u!r}")

    def handle_starttag(self, tag: str, attrs_list: list[tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        line = self.getpos()[0]
        attrs: dict[str, str | None] = {k.lower(): v for k, v in attrs_list}

        # 1. Duplicate id check
        elem_id = attrs.get("id")
        if elem_id is not None and elem_id != "":
            self.v.stats["html_ids"] += 1
            if elem_id in self.seen_ids:
                self.v.error(
                    f"_site/index.html:{line}: duplicate id={elem_id!r} "
                    f"(first seen at line {self.seen_ids[elem_id]})"
                )
            else:
                self.seen_ids[elem_id] = line

        # 2. Empty href="" check
        if tag_l in ("a", "link", "area") and "href" in attrs:
            self.v.stats["html_links"] += 1
            href_val = attrs["href"]
            if href_val is None or not href_val.strip():
                self.v.error(f"_site/index.html:{line}: <{tag_l}> has empty href attribute")

        # 3. Missing alt on <img>
        if tag_l == "img":
            self.v.stats["html_images"] += 1
            if "alt" not in attrs or attrs["alt"] is None:
                src = attrs.get("src", "")
                self.v.error(f"_site/index.html:{line}: <img> missing alt attribute (src={src!r})")

        # 4. target="_blank" without rel="noopener noreferrer"
        target_val = attrs.get("target")
        if target_val is not None and target_val.strip().lower() == "_blank":
            rel_val = attrs.get("rel") or ""
            rel_tokens = {tok.lower() for tok in rel_val.split()}
            missing = {"noopener", "noreferrer"} - rel_tokens
            if missing:
                href = attrs.get("href", "")
                self.v.error(
                    f"_site/index.html:{line}: <{tag_l} target=\"_blank\"> missing rel token(s) "
                    f"{sorted(missing)} (href={href!r})"
                )

        # 5. Missing local file references on standard attributes
        for attr_name in self.LOCAL_ATTRS.get(tag_l, ()):
            val = attrs.get(attr_name)
            if val is not None and val.strip():
                self._check_site_file(val, f"_site/index.html:{line} <{tag_l} {attr_name}>")

        # 5b. True lazy-loading check on demo videos
        if tag_l == "video" and "data-autoplay-video" in attrs:
            self._in_lazy_video = True
            self._lazy_video_sources = 0
            self._lazy_video_line = line
            if "autoplay" in attrs:
                self.v.error(
                    f"_site/index.html:{line}: <video data-autoplay-video> must not set HTML autoplay attribute"
                )
            if (attrs.get("preload") or "").strip().lower() != "none":
                self.v.error(
                    f"_site/index.html:{line}: <video data-autoplay-video> should use preload=\"none\""
                )
            if "poster" in attrs and (attrs.get("poster") or "").strip():
                self.v.error(
                    f"_site/index.html:{line}: <video data-autoplay-video> should use data-poster instead of static poster"
                )
            if not (attrs.get("data-poster") or "").strip():
                self.v.error(
                    f"_site/index.html:{line}: <video data-autoplay-video> is missing data-poster"
                )

        if tag_l == "source" and self._in_lazy_video:
            if (attrs.get("src") or "").strip():
                self.v.error(
                    f"_site/index.html:{line}: <source> inside <video data-autoplay-video> should use data-src instead of src"
                )
            if (attrs.get("data-src") or "").strip():
                self._lazy_video_sources += 1
            else:
                self.v.error(
                    f"_site/index.html:{line}: <source> inside <video data-autoplay-video> is missing data-src"
                )

        # 6. Missing local file references on custom media data-* attributes
        for attr_name in self.DATA_LOCAL_ATTRS:
            val = attrs.get(attr_name)
            if val is not None and val.strip():
                self._check_site_file(val, f"_site/index.html:{line} <{tag_l} {attr_name}>")

        # 7. OG / Twitter image meta check against built _site
        if tag_l == "meta":
            prop = (attrs.get("property") or attrs.get("name") or "").lower()
            if prop in ("og:image", "twitter:image"):
                content = attrs.get("content") or ""
                if content.strip():
                    self._check_site_file(content, f"_site/index.html:{line} <meta {prop}>")

        # 8. Capture JSON-LD script blocks
        if tag_l == "script" and (attrs.get("type") or "").strip().lower() == "application/ld+json":
            self._in_jsonld = True
            self._jsonld_buf = []
            self._jsonld_line = line

    def handle_data(self, data: str) -> None:
        if self._in_jsonld:
            self._jsonld_buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        tag_l = tag.lower()
        if tag_l == "video" and self._in_lazy_video:
            if self._lazy_video_sources == 0:
                self.v.error(
                    f"_site/index.html:{self._lazy_video_line}: <video data-autoplay-video> has no <source data-src>"
                )
            self._in_lazy_video = False
            self._lazy_video_sources = 0
        if tag_l == "script" and self._in_jsonld:
            raw = "".join(self._jsonld_buf).strip()
            self._in_jsonld = False
            self._jsonld_buf = []
            try:
                json.loads(raw)
            except Exception as exc:
                self.v.error(
                    f"_site/index.html:{self._jsonld_line}: invalid JSON-LD script block: {exc}"
                )

    def finalize(self) -> None:
        for frag, line in self.fragment_refs:
            if frag not in self.seen_ids:
                self.v.error(
                    f"_site/index.html:{line}: internal anchor href=\"#{frag}\" "
                    "does not match any element id"
                )


def main(argv: list[str] | None = None) -> int:
    default_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Validate Jekyll site data, media, and built HTML.")
    parser.add_argument("--root", type=Path, default=default_root, help="Repository root directory")
    parser.add_argument("--site-dir", type=Path, default=None, help="Built Jekyll _site directory")
    parser.add_argument(
        "--require-site",
        action="store_true",
        help="Fail if built _site/index.html is missing (auto-enabled when CI=true)",
    )
    parser.add_argument(
        "--skip-site",
        action="store_true",
        help="Skip validating built _site/index.html",
    )
    args = parser.parse_args(argv)

    root = args.root.resolve()
    site_dir = (args.site_dir if args.site_dir is not None else root / "_site").resolve()
    require_site = args.require_site or os.environ.get("CI", "").lower() == "true"

    validator = SiteValidator(root, site_dir)
    validator.validate_config_and_index()
    validator.validate_data_files()
    validator.validate_static_assets()
    if not args.skip_site:
        validator.validate_built_site(require_site=require_site)

    for w in validator.warnings:
        print(f"[WARN]  {w}")

    if validator.errors:
        for e in validator.errors:
            print(f"[ERROR] {e}", file=sys.stderr)
        print(
            f"\nValidation FAILED with {len(validator.errors)} error(s) "
            f"and {len(validator.warnings)} warning(s).",
            file=sys.stderr,
        )
        return 1

    s = validator.stats
    print(
        "Validation PASSED: "
        f"{s['yaml_files']} YAML files, "
        f"{s['media_checked']} media assets, "
        f"{s['fonts_checked']} WOFF2 fonts, "
        f"{s['html_links']} HTML links, "
        f"{s['html_images']} HTML images, "
        f"{s['html_ids']} unique IDs checked "
        f"({len(validator.warnings)} warning(s))."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
