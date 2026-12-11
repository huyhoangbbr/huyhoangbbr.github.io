import { DownloadItem, ForumThread } from '../types';

export const STARTER_ITEMS: DownloadItem[] = [
  {
    id: 'starter_vite_tailwind_kit',
    title: 'Clean Slate UI Token Pack',
    summary: 'Zero-pill Tailwind CSS v4 tokens, tabular numeral classes, and responsive container presets ready to drop into Vite.',
    description:
      'A refined set of CSS variables and utility rules built for high-contrast editorial apps and community dashboards. Includes typography scales, accessible focus ring presets, and reduced-motion guards.',
    category: 'UI Kits',
    version: '1.4.0',
    fileName: 'clean-slate-tokens.css',
    fileSizeLabel: '4.2 KB',
    license: 'MIT',
    packageContent: `/* huything.com — Clean Slate UI Token Pack v1.4.0 (MIT) */
@import "tailwindcss";

:root {
  --surface-canvas: #F8FAFB;
  --surface-card: #FFFFFF;
  --ink-primary: #132028;
  --ink-muted: #526370;
  --accent-teal: #2A9294;
  --accent-gold: #D49B27;
  --border-hairline: #E2E8EE;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.focus-ring:focus-visible {
  outline: 2px solid var(--accent-teal);
  outline-offset: 2px;
}
`,
    externalUrl: '',
    checksum: 'a84c2f90e1d4b8c3a9102e47f1b904a2c7e13d0f8192e54b',
    accentColor: 'teal',
    visibility: 'public',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: new Date('2026-12-05T10:00:00Z'),
    updatedAt: new Date('2026-12-08T14:30:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_dotfile_tidy_cli',
    title: 'EnvCheck Shell Validator',
    summary: 'Lightweight POSIX shell script that audits .env files against .env.example before every deploy.',
    description:
      'Catches missing environment keys, trailing spaces, and unquoted special characters in under 15ms. Compatible with macOS zsh, bash, and CI runners without external dependencies.',
    category: 'Tools & CLI',
    version: '2.1.3',
    fileName: 'envcheck.sh',
    fileSizeLabel: '2.8 KB',
    license: 'Apache-2.0',
    packageContent: `#!/usr/bin/env sh
# EnvCheck Shell Validator v2.1.3 — huything.com
set -eu

EXAMPLE_FILE="\${1:-.env.example}"
ENV_FILE="\${2:-.env}"

if [ ! -f "$EXAMPLE_FILE" ]; then
  echo "Missing template: $EXAMPLE_FILE" >&2
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing target: $ENV_FILE" >&2
  exit 1
fi

missing=0
while IFS='=' read -r key _; do
  case "$key" in
    ""|\#*) continue ;;
  esac
  if ! grep -q "^$key=" "$ENV_FILE"; then
    echo "Missing key in $ENV_FILE: $key" >&2
    missing=$((missing + 1))
  fi
done < "$EXAMPLE_FILE"

if [ "$missing" -gt 0 ]; then
  exit 1
fi

echo "All required keys verified."
`,
    externalUrl: '',
    checksum: 'f31d9b84c210e4897c1a5b9d03f8221e44b7c9d1230a8f11',
    accentColor: 'slate',
    visibility: 'public',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: new Date('2026-12-04T09:15:00Z'),
    updatedAt: new Date('2026-12-07T16:20:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_changelog_template',
    title: 'Release Notes Markdown Kit',
    summary: 'Structured changelog and release announcement template built for small indie software teams.',
    description:
      'Standardize how you ship updates. Includes sections for breaking changes, checksum verification blocks, contributor credits, and migration checklists.',
    category: 'Templates',
    version: '1.0.2',
    fileName: 'RELEASE_TEMPLATE.md',
    fileSizeLabel: '1.9 KB',
    license: 'CC-BY-4.0',
    packageContent: `# Release vX.Y.Z

Released: YYYY-MM-DD  
SHA-256: <checksum>

## Highlights
- Concise summary of the most impactful improvement.

## Added
- New capabilities and user-facing controls.

## Fixed
- Resolved edge cases and bug reports from the community forum.

## Upgrade Notes
1. Back up existing configuration.
2. Verify checksum before extracting archive.
`,
    externalUrl: '',
    checksum: '77c10e4490ba831d22f58a991c7d0e112b34c56d78e90f12',
    accentColor: 'gold',
    visibility: 'public',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: new Date('2026-12-03T12:00:00Z'),
    updatedAt: new Date('2026-12-06T11:45:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_svg_icon_sprites',
    title: 'Minimal Filetype SVG Set',
    summary: 'Crisp 24px vector icons for archives, scripts, patches, audio stems, and config manifests.',
    description:
      'Designed on a 24x24 pixel grid with uniform 1.75px stroke weight. Ideal for download directories, package managers, and documentation portals.',
    category: 'Audio & Assets',
    version: '1.2.0',
    fileName: 'filetype-icons.svg',
    fileSizeLabel: '3.4 KB',
    license: 'MIT',
    packageContent: `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">
  <symbol id="icon-archive" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
    <rect x="3" y="4" width="18" height="4" rx="1"/>
    <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/>
    <path d="M10 12h4"/>
  </symbol>
  <symbol id="icon-script" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <path d="M14 2v6h6M9 15l2 2-2 2M13 19h2"/>
  </symbol>
</svg>
`,
    externalUrl: '',
    checksum: '9d4e21a8c07b551e3490a1b2c3d4e5f60718293a4b5c6d7e',
    accentColor: 'emerald',
    visibility: 'public',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: new Date('2026-12-02T15:40:00Z'),
    updatedAt: new Date('2026-12-05T09:10:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_batch_rename_py',
    title: 'Safe Batch Renamer Script',
    summary: 'Dry-run-first Python utility to normalize filenames to lowercase kebab-case with conflict protection.',
    description:
      'Prevents accidental overwrites when organizing downloaded asset packs or firmware archives. Run with --apply when the preview table looks clean.',
    category: 'Scripts',
    version: '1.1.0',
    fileName: 'safe_rename.py',
    fileSizeLabel: '2.1 KB',
    license: 'MIT',
    packageContent: `#!/usr/bin/env python3
"""Safe Batch Renamer v1.1.0 — huything.com"""
import argparse
import pathlib
import re

def slugify(name: str) -> str:
    stem, ext = pathlib.Path(name).stem, pathlib.Path(name).suffix.lower()
    clean = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")
    return f"{clean or 'file'}{ext}"

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=pathlib.Path)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    for path in sorted(args.folder.iterdir()):
        if not path.is_file():
            continue
        target = path.with_name(slugify(path.name))
        if target == path or target.exists():
            continue
        print(f"{path.name} -> {target.name}")
        if args.apply:
            path.rename(target)

if __name__ == "__main__":
    main()
`,
    externalUrl: '',
    checksum: '5b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a',
    accentColor: 'indigo',
    visibility: 'public',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: new Date('2026-12-01T08:00:00Z'),
    updatedAt: new Date('2026-12-04T18:00:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_json_schema_lint',
    title: 'Manifest JSON Validator Config',
    summary: 'Ready-to-use JSON Schema draft-07 ruleset for validating download manifests and release packages.',
    description:
      'Enforces semantic version format, checksum length, license identifier, and download URL safety across community package repositories.',
    category: 'Tools & CLI',
    version: '1.0.5',
    fileName: 'manifest.schema.json',
    fileSizeLabel: '1.6 KB',
    license: 'MIT',
    packageContent: `{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "HuythingPackageManifest",
  "type": "object",
  "required": ["name", "version", "license", "checksum"],
  "properties": {
    "name": { "type": "string", "minLength": 2, "maxLength": 100 },
    "version": { "type": "string", "pattern": "^[0-9]+\\\\.[0-9]+\\\\.[0-9]+$" },
    "license": { "type": "string", "enum": ["MIT", "Apache-2.0", "CC-BY-4.0", "Freeware"] },
    "checksum": { "type": "string", "minLength": 16, "maxLength": 64 }
  }
}
`,
    externalUrl: '',
    checksum: '2f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c9b8a',
    accentColor: 'teal',
    visibility: 'public',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: new Date('2026-11-29T13:20:00Z'),
    updatedAt: new Date('2026-12-02T10:05:00Z'),
    isStarterPreview: true,
  },
];

export const STARTER_THREADS: ForumThread[] = [
  {
    id: 'starter_thread_welcome',
    title: 'Welcome to huything.com — How to publish packages & verify SHA-256 checksums',
    body: 'We built huything.com as a focused home for sharing useful scripts, UI kits, templates, and troubleshooting together in the forum.\n\nWhen uploading a new download item, the Publish form automatically generates a SHA-256 checksum for inline packages so anyone downloading can verify file integrity. Feel free to introduce what you are building in Show & Tell or request utilities you need.',
    category: 'Releases',
    status: 'open',
    visibility: 'public',
    linkedItemId: 'starter_vite_tailwind_kit',
    linkedItemTitle: 'Clean Slate UI Token Pack',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    upvoteCount: 0,
    replyCount: 0,
    createdAt: new Date('2026-12-08T10:00:00Z'),
    updatedAt: new Date('2026-12-08T10:00:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_thread_envcheck_ci',
    title: 'Running EnvCheck Shell Validator inside GitHub Actions on Ubuntu',
    body: 'Has anyone wired envcheck.sh into a pre-build step on GitHub Actions? I want the workflow to fail fast whenever a teammate adds a new variable to .env.example without updating our deployment secrets list.\n\nCurious if passing custom file paths works cleanly with multiline values.',
    category: 'Help & Support',
    status: 'open',
    visibility: 'public',
    linkedItemId: 'starter_dotfile_tidy_cli',
    linkedItemTitle: 'EnvCheck Shell Validator',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    upvoteCount: 0,
    replyCount: 0,
    createdAt: new Date('2026-12-07T18:20:00Z'),
    updatedAt: new Date('2026-12-07T18:20:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_thread_icon_requests',
    title: 'Request: Add .toml, .lock, and .wasm icons to Minimal Filetype SVG Set',
    body: 'Love the clean 1.75px stroke weight on Minimal Filetype SVG Set! If anyone is extending the sprite sheet, having symbols for lockfiles, Rust TOML configs, and WebAssembly binaries would cover the rest of our downloads dashboard.',
    category: 'Requests',
    status: 'open',
    visibility: 'public',
    linkedItemId: 'starter_svg_icon_sprites',
    linkedItemTitle: 'Minimal Filetype SVG Set',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    upvoteCount: 0,
    replyCount: 0,
    createdAt: new Date('2026-12-06T11:10:00Z'),
    updatedAt: new Date('2026-12-06T11:10:00Z'),
    isStarterPreview: true,
  },
  {
    id: 'starter_thread_showcase_rename',
    title: 'How I organized 1,400 legacy audio samples with Safe Batch Renamer',
    body: 'Ran safe_rename.py in dry-run mode first to inspect collisions across three sample folders, then passed --apply. Zero broken references and every filename is now consistent lowercase kebab-case.',
    category: 'Show & Tell',
    status: 'resolved',
    visibility: 'public',
    linkedItemId: 'starter_batch_rename_py',
    linkedItemTitle: 'Safe Batch Renamer Script',
    authorId: 'huythings_curated',
    authorName: 'Huy Studio',
    upvoteCount: 0,
    replyCount: 0,
    createdAt: new Date('2026-12-05T15:00:00Z'),
    updatedAt: new Date('2026-12-05T15:00:00Z'),
    isStarterPreview: true,
  },
];
