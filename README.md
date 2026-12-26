# Chaoyi Xu — Academic Homepage

Source repository for [https://co1one.github.io](https://co1one.github.io), built with Jekyll and deployed via GitHub Pages.

## Directory Structure

```text
.
├── .github/
│   └── workflows/
│       └── validate.yml       # Read-only CI build & static validation (no Pages deploy)
├── _config.yml                # Site metadata, profile info, SEO & build config
├── index.md                   # Homepage narrative (About Me, Openings) & section assembly
├── robots.txt                 # Search engine crawler & sitemap directives
├── scripts/
│   └── validate_site.py       # Static validator (YAML, media dimensions, fonts, built HTML)
├── _data/
│   ├── publications.yml       # Structured publications list (topics, awards, links, BibTeX)
│   ├── projects.yml           # Structured projects list (categories, links, media)
│   ├── experience.yml         # Research & industry experience timeline
│   └── life_photos.yml        # "Moments along the way" carousel photos
├── _layouts/
│   └── homepage.html          # Main layout (sidebar, TOC, JSON-LD, lightbox/QR dialogs)
├── _includes/
│   ├── publications.md        # Publications renderer (filters, video/image teasers, BibTeX)
│   ├── projects.md            # Projects renderer (category filter, media, links)
│   ├── experience.md          # Experience renderer
│   └── life-carousel.html     # Life photos horizontal carousel
├── _sass/
│   └── minimal-light.scss     # Unified light-theme design system
└── assets/
    ├── css/style.scss         # Stylesheet entrypoint
    ├── fonts/                 # Self-hosted Latin WOFF2 webfonts (Crimson Pro, Inter, Ubuntu Mono)
    ├── js/                    # Interactive scripts (site.js, life-carousel.js)
    ├── img/                   # Optimized WebP images & PNG/ICO favicons
    │   ├── info/              # Avatar, 1200×630 og-card.png, WeChat QR, institution logos, favicons
    │   ├── publications/      # Publication teaser images (.webp)
    │   ├── projects/          # Project teaser images (.webp)
    │   └── life/              # Life carousel photos (.webp)
    ├── video/                 # Lightweight MP4/WebM demo clips & WebP posters
    └── files/                 # Downloadable PDFs (e.g., patents, competition documents)
```

## Local Preview

If your shell uses a local proxy that interferes with Bundler or localhost preview, clear it first:

```bash
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY
```

Install dependencies (first time only) and start the local Jekyll server:

```bash
bundle install
bundle exec jekyll serve --host 127.0.0.1 --port 4001 --no-watch
```

Then open [http://127.0.0.1:4001](http://127.0.0.1:4001) (or run the default shorthand `bundle exec jekyll serve` to preview with live reload on [http://127.0.0.1:4000](http://127.0.0.1:4000)).

To verify a clean static build matching GitHub Pages `--safe` mode and run the integrity validator:

```bash
bundle exec jekyll build --safe --destination /tmp/jekyll-site-preview
python3 scripts/validate_site.py --site-dir /tmp/jekyll-site-preview --require-site
```

You can also run `python3 scripts/validate_site.py` directly at any time (requires only Python 3 + `PyYAML`) to verify `_config.yml`, all `_data/*.yml` schemas, local media existence and `width`/`height` alignment, WOFF2 font binaries, and (when `_site/index.html` is present) HTML link/accessibility/ID integrity. GitHub Actions runs this same read-only check automatically via `.github/workflows/validate.yml` on pushes and pull requests without changing native GitHub Pages deployment.

## Content Updates

- **Profile, Contact & SEO**: Edit `_config.yml`.
- **About Me & Openings**: Edit `index.md`.
- **Publications**: Add an entry under `main:` in `_data/publications.yml` (`id`, `title`, `authors`, `year`, `conference_short`, `selected`, `topics`, `award`, `pdf`, `page`, `code`, `github_repo`, `bibtex`, `media_type`, `image`, `width`, `height`, plus `video_mp4`/`video_webm` for video teasers). Your name (`site.title`) is highlighted automatically in templates—write plain text in `authors`.
- **Projects**: Add an entry under `main:` in `_data/projects.yml` (`id`, `title`, `category`, `year`, `selected`, `overview`, links including `patent`, and media fields). Put downloadable PDFs under `assets/files/`.
- **Experience**: Add an entry under `main:` in `_data/experience.yml` with the organization logo in `assets/img/info/`.
- **Life Photos**: Prepend an entry in `_data/life_photos.yml` (rendered in YAML order) with the compressed `.webp` file under `assets/img/life/`.

## Media Optimization Guidelines

Keep the repository fast and lightweight by optimizing all new media before committing:

- **Self-hosted webfonts & social preview card**: All site typography (`Crimson Pro` 400/600/700 + 400/600 italic, `Inter` 400/500/600, `Ubuntu Mono` 400; Latin subset static WOFF2, ~189 KB total) is self-hosted under `assets/fonts/` to eliminate external Google Fonts dependencies and improve first-paint reliability. Social link previews use the `1200×630` PNG card at `assets/img/info/og-card.png`.
- **Static images (papers, projects, life photos)**: Resize to max width/long edge `1280px` and encode as `.webp` (`quality=84`). Keep institution logos under `360px` wide (preserving alpha transparency) and avatar around `480px` wide. Always record the exact `width` and `height` in `_data/*.yml` to prevent layout shift (CLS).
- **Animated demos (avoid large GIFs)**: Convert GIFs/recordings to muted looping MP4 + WebM with a matching WebP poster under `assets/video/`:

```bash
# MP4 (H.264, faststart, max 800px wide, even dimensions)
ffmpeg -i demo.gif -vf "scale='trunc(min(800,iw)/2)*2':-2:flags=lanczos" \
  -c:v libx264 -pix_fmt yuv420p -movflags +faststart -crf 24 -preset slow -an \
  assets/video/demo.mp4

# WebM (VP9)
ffmpeg -i demo.gif -vf "scale='trunc(min(800,iw)/2)*2':-2:flags=lanczos" \
  -c:v libvpx-vp9 -crf 33 -b:v 0 -deadline good -cpu-used 2 -row-mt 1 -an \
  assets/video/demo.webm

# Poster frame (.webp, exact same dimensions as video)
ffmpeg -i assets/video/demo.mp4 -vframes 1 -q:v 84 assets/video/demo_poster.webp
```

## License & Acknowledgements

Site layout originally adapted from the [Minimal Light](https://github.com/yaoyao-liu/minimal-light) theme (CC0 1.0 Universal; see [LICENSE](LICENSE)).
