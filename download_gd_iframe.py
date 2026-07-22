#!/usr/bin/env python3
"""
Download a GameDistribution iframe game for offline / local testing.

Example iframe URL:
  https://html5.gamedistribution.com/rvvASMiM/<gameId>/index.html?gd_sdk_referrer_url=...&gd_zone_config=...

Usage:
  python3 download_gd_iframe.py "https://html5.gamedistribution.com/rvvASMiM/c5be9cc2.../index.html?..."
  python3 download_gd_iframe.py --game-id c5be9cc2dc6146668cc23aa83bf1bd5b
  python3 download_gd_iframe.py URL --out ~/Downloads/my-game --link-parent ~/Downloads/geometry-rush-parent
"""

from __future__ import annotations

import argparse
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Iterable, Optional, Set

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)

ASSET_EXT = (
    r"js|css|json|png|jpe?g|gif|webp|svg|ico|mp3|ogg|wav|m4a|"
    r"woff2?|ttf|otf|atlas|xml|fnt|bin|wasm|data|unityweb|bundle|hash"
)

ABS_GD_HOSTS = (
    "html5.gamedistribution.com",
    "html5.api.gamedistribution.com",
)


def parse_iframe_url(url: str) -> tuple[str, str, str]:
    """
    Returns (game_id, base_url_without_query, clean_index_url).
    base_url = https://html5.gamedistribution.com/rvvASMiM/<gameId>
    """
    raw = url.strip()
    if raw.startswith("//"):
        raw = "https:" + raw
    parsed = urllib.parse.urlparse(raw)
    if not parsed.scheme:
        raw = "https://" + raw
        parsed = urllib.parse.urlparse(raw)

    m = re.search(r"/rvvASMiM/([a-f0-9]{32})/?", parsed.path, flags=re.I)
    if not m:
        # also allow bare game id path: /<32hex>/
        m = re.search(r"/([a-f0-9]{32})(?:/|$)", parsed.path, flags=re.I)
    if not m:
        raise ValueError(
            "Không tìm thấy gameId (32 hex) trong URL. "
            "Cần dạng .../rvvASMiM/<gameId>/index.html"
        )

    game_id = m.group(1).lower()
    host = parsed.netloc or "html5.gamedistribution.com"
    base = f"https://{host}/rvvASMiM/{game_id}"
    index_url = f"{base}/index.html"
    return game_id, base, index_url


def http_get(url: str, dest: Optional[Path] = None, timeout: int = 120) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = resp.read()
            content_type = (resp.headers.get("Content-Type") or "").lower()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code} cho {url}") from e
    except urllib.error.URLError as e:
        raise RuntimeError(f"Không tải được {url}: {e.reason}") from e

    # GD/S3 sometimes returns 200 HTML "Not found at origin!"
    if data.strip().startswith(b"<html>") and b"Not found" in data:
        raise RuntimeError(f"Remote 404-like body cho {url}")
    if "text/html" in content_type and dest and dest.suffix.lower() not in {
        "",
        ".html",
        ".htm",
    }:
        # unexpected HTML for a binary asset
        if b"Not found" in data or len(data) < 200:
            raise RuntimeError(f"Nhận HTML thay vì asset: {url}")

    if dest is not None:
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    return data


def is_skippable_ref(ref: str) -> bool:
    ref = ref.strip()
    if not ref or ref.startswith(("#", "data:", "blob:", "javascript:", "mailto:")):
        return True
    return False


def normalize_ref(ref: str, base: str) -> Optional[str]:
    """Return absolute URL under the game base, or None if external/skip."""
    if is_skippable_ref(ref):
        return None
    abs_url = urllib.parse.urljoin(base.rstrip("/") + "/", ref)
    parsed = urllib.parse.urlparse(abs_url)
    if parsed.scheme not in ("http", "https"):
        return None
    # keep same-game assets; also allow absolute GD urls under same gameId
    if "gamedistribution.com" in parsed.netloc:
        if "/rvvASMiM/" in parsed.path:
            return abs_url.split("?", 1)[0]
        # other GD CDN (api) — skip by default (SDK), not part of iframe game package
        return None
    # relative resolved to game host only
    if parsed.netloc.endswith("gamedistribution.com"):
        return abs_url.split("?", 1)[0]
    return None


def extract_refs_from_text(text: str, base: str, source_url: str = "") -> Set[str]:
    found: Set[str] = set()
    # Always trust explicit HTML/Unity config references
    patterns = [
        rf"""(?:src|href)\s*=\s*["']([^"']+)["']""",
        rf"""url\(\s*["']?([^"')]+)["']?\s*\)""",
        r"""(?:dataUrl|frameworkUrl|codeUrl|workerUrl|loaderUrl|streamingAssetsUrl)\s*:\s*["']([^"']+)["']""",
    ]
    # Broad extension scrape only on HTML (JS minify produces many false paths)
    is_html = source_url.endswith(".html") or source_url.endswith(".htm") or "<html" in text[:300].lower()
    if is_html:
        patterns.append(rf"""["']([^"']+\.(?:{ASSET_EXT}))["']""")

    junk_names = {
        "o",
        "s",
        "window.location.href",
        "document.URL",
        "p.streamingAssetsUrl,document.URL",
    }

    for pat in patterns:
        for m in re.findall(pat, text, flags=re.I):
            ref = m.strip()
            if ref in junk_names or "/" not in ref and not ref.startswith("."):
                # allow simple names like icon.png
                if "." not in ref:
                    continue
            # skip obvious JS expressions
            if any(ch in ref for ch in " ,;()+={}[]"):
                continue
            if ref.startswith(("zlib/", "utils/", "inflate.js")) and not is_html:
                continue
            url = normalize_ref(ref, base)
            if url:
                # Don't enqueue bare StreamingAssets dir
                path = urllib.parse.urlparse(url).path.rstrip("/")
                if path.endswith("/StreamingAssets"):
                    continue
                found.add(url)
    return found


def local_path_for(url: str, base: str, out_dir: Path) -> Path:
    base_prefix = base.rstrip("/") + "/"
    if url.startswith(base_prefix):
        rel = url[len(base_prefix) :]
    else:
        # fallback: use path after gameId
        m = re.search(r"/rvvASMiM/[a-f0-9]{32}/(.+)$", url, flags=re.I)
        rel = m.group(1) if m else Path(urllib.parse.urlparse(url).path).name
    rel = urllib.parse.unquote(rel)
    return out_dir / rel


def download_game(
    iframe_url: Optional[str] = None,
    game_id: Optional[str] = None,
    out_dir: Optional[Path] = None,
    link_parent: Optional[Path] = None,
    max_passes: int = 3,
) -> Path:
    """
    Download iframe game package to out_dir.

    - iframe_url: full GD iframe URL (preferred)
    - game_id: 32-hex id if URL not given
    - out_dir: destination folder (default: ~/Downloads/gd-<gameId>)
    - link_parent: if set, symlink into <link_parent>/rvvASMiM/<gameId>
    """
    if iframe_url:
        game_id, base, index_url = parse_iframe_url(iframe_url)
    elif game_id:
        game_id = game_id.strip().lower()
        if not re.fullmatch(r"[a-f0-9]{32}", game_id):
            raise ValueError("game_id phải là 32 ký tự hex")
        base = f"https://html5.gamedistribution.com/rvvASMiM/{game_id}"
        index_url = f"{base}/index.html"
    else:
        raise ValueError("Cần iframe_url hoặc game_id")

    if out_dir is None:
        out_dir = Path.home() / "Downloads" / f"gd-{game_id}"
    out_dir = out_dir.expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"[gd-dl] gameId = {game_id}")
    print(f"[gd-dl] base   = {base}")
    print(f"[gd-dl] out    = {out_dir}")

    # Seed with index.html
    queue: Set[str] = {index_url}
    # Common Unity filenames sometimes only appear after loader loads — probe later
    downloaded: Set[str] = set()
    failed: Set[str] = set()

    for pass_i in range(1, max_passes + 1):
        print(f"[gd-dl] pass {pass_i}/{max_passes} — queue={len(queue)}")
        batch = sorted(queue - downloaded - failed)
        queue.clear()
        if not batch:
            break

        for url in batch:
            dest = local_path_for(url, base, out_dir)
            try:
                print(f"  ↓ {url}")
                data = http_get(url, dest)
                downloaded.add(url)
                size_kb = len(data) / 1024
                print(f"    → {dest.relative_to(out_dir)} ({size_kb:.1f} KiB)")

                # Parse text-ish files for more refs
                ctype_guess = dest.suffix.lower()
                if ctype_guess in {".html", ".htm", ".js", ".css", ".json", ".xml", ".loader"} or (
                    ctype_guess == "" and b"<html" in data[:200].lower()
                ):
                    try:
                        text = data.decode("utf-8", errors="ignore")
                    except Exception:
                        text = ""
                    if text:
                        for ref in extract_refs_from_text(text, base, source_url=url):
                            if ref not in downloaded and ref not in failed:
                                queue.add(ref)

                # Unity: if we see loader.js, also try sibling .unityweb build files only
                name = dest.name
                if name.endswith(".loader.js"):
                    stem = name[: -len(".loader.js")]
                    for suffix in (
                        ".data.unityweb",
                        ".framework.js.unityweb",
                        ".wasm.unityweb",
                    ):
                        guess = f"{base}/Build/{stem}{suffix}"
                        if guess not in downloaded and guess not in failed:
                            queue.add(guess)

            except Exception as e:
                failed.add(url)
                print(f"    ✗ {e}")

    # Optional: empty StreamingAssets is fine for many Unity embeds
    print(f"[gd-dl] done. files={len(downloaded)} failed={len(failed)}")
    if failed:
        print("[gd-dl] failed URLs:")
        for u in sorted(failed):
            print(f"  - {u}")

    if link_parent:
        link_into_parent(out_dir, game_id, Path(link_parent).expanduser().resolve())

    return out_dir


def link_into_parent(out_dir: Path, game_id: str, parent: Path) -> Path:
    """Create parent/rvvASMiM/<gameId> -> out_dir and parent alias if useful."""
    target_dir = parent / "rvvASMiM"
    target_dir.mkdir(parents=True, exist_ok=True)
    link = target_dir / game_id
    if link.exists() or link.is_symlink():
        link.unlink()
    link.symlink_to(out_dir)
    print(f"[gd-dl] linked {link} -> {out_dir}")
    print(f"[gd-dl] local URL: http://localhost:8080/rvvASMiM/{game_id}/index.html")
    return link


def main(argv: Optional[Iterable[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Download GameDistribution iframe game for local offline testing"
    )
    parser.add_argument(
        "url",
        nargs="?",
        help="Full iframe URL (html5.gamedistribution.com/rvvASMiM/<id>/index.html?...)",
    )
    parser.add_argument("--game-id", help="32-hex game id (alternative to URL)")
    parser.add_argument(
        "--out",
        type=Path,
        help="Output directory (default: ~/Downloads/gd-<gameId>)",
    )
    parser.add_argument(
        "--link-parent",
        type=Path,
        help="Symlink into <parent>/rvvASMiM/<gameId> (e.g. geometry-rush-parent)",
    )
    parser.add_argument(
        "--passes",
        type=int,
        default=3,
        help="Max crawl passes over discovered assets (default: 3)",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)

    if not args.url and not args.game_id:
        parser.error("Cần URL iframe hoặc --game-id")

    try:
        download_game(
            iframe_url=args.url,
            game_id=args.game_id,
            out_dir=args.out,
            link_parent=args.link_parent,
            max_passes=args.passes,
        )
    except Exception as e:
        print(f"[gd-dl] ERROR: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
