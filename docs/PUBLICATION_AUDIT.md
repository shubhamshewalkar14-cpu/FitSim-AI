# FitSim AI — public repository review

**23 December 2026.** Scope: local Git history through `e2b6445` and the accompanying publication fixes. This review covers the repository, not the security of a production deployment or the medical accuracy of workout demonstrations.

## What was checked

- Both local branches, all 11 historical commits (including reflog traversal), the index and working files. The checkout was not shallow. The initial object inventory included 505 blobs, including two unreachable blobs; the latter are not part of a normal branch push. No submodules or Git LFS pointers were found.
- Gitleaks 8.30.1 with redaction on full history and the index, plus a separate local content and filename check of Git objects and the proposed files. No actual API credentials, private keys, personal account records, local environment files, SQLite files or database dumps were identified. The three tracked [setup templates](../config/) are intentional. Local environment files and databases are not publication artifacts.
- Examples in previous commits include development database defaults, CI/test-only values, local backup filenames and a test-database fingerprint. These are not private database contents. The fixes remove the defaults and identifying backup details from current setup files and notes, not from previous commits. If a published example password was ever used outside a disposable system, change it there before publication. Rewriting Git alone would not revoke it.
- The largest file in any revision is 7,039,500 bytes (6.71 MiB), below [GitHub's 50 MiB warning and 100 MiB block](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github). No size-related history cleanup is needed.

## Media and redistribution

See the [asset notices](../frontend/public/ASSET_NOTICES.md) for the upstream license, photo pages and permitted uses. The production build includes those notices. They do not grant a license to the whole FitSim application.

- Inspected all four historical GLB versions: two earlier five-action rigs and two current 19-action rigs. Each contains 15 embedded textures and uses Ara 3D Gen; no sidecar assets or unrelated CMU motion clips appeared in the files. The exporter revision is pinned to the source of package version 0.29.1. The [model manifest](../frontend/public/models/manifest.json) distinguishes character data, weight props and baked exercise motions.
- All four bundled JPEGs matched the credited free Unsplash photos. One matched byte-for-byte. For the other three, full-resolution RGB comparison against the corresponding source renditions gave a mean absolute difference below 0.006 per channel on a 0–255 scale. No personal progress photos or camera recordings were found.
- Professional exercise review is separate from redistribution. The [validation procedure](VALIDATION_WORKFLOW.md) still applies. Do not imply professional certification, photographer endorsement or additional rights to a person's likeness.

## Before a later publication

1. Review the exact changes and author identity. Keep private recordings, exports, environment files, database copies and credential files out of Git. The [ignore rules](../.gitignore) do not remove files already tracked.
2. For changed content, rerun the checks below from the repository root. Inspect findings privately. If a real credential is ever discovered, revoke or rotate it and remove it from all affected revisions before publishing.
3. Retain third-party notices. Review replacement binaries independently; a passing metadata check alone is not evidence of a redistribution license.

```sh
git status --short --branch
git diff --cached --check
git ls-files -ci --exclude-standard
gitleaks git --redact=100 --log-opts="--all --reflog --full-history -m" --max-decode-depth=3 --max-archive-depth=2 .
gitleaks git --staged --redact=100 .
npm --prefix frontend run audit:models -- --assets-only
```

No scanner guarantees that every sensitive value is recognizable. This review does not cover GitHub settings, other clones or future commits.
