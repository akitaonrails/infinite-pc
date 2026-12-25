# Contributing to Infinite PC

Infinite PC runs era-specific IBM PC exhibits in the browser using v86 and PCem. This guide applies to human and AI-assisted contributions.

## Project layout

- `src/` contains the Vite frontend, exhibit catalog, software metadata, and emulator adapters. See [frontend contributor guidance](src/AGENTS.md) before editing this directory.
- `public/assets/` contains browser artwork and sounds. `scripts/` contains media tooling, Node and Python tests, and browser smoke checks.
- `deploy/` contains Docker configuration and example media manifests. `docs/` contains provisioning guides, screenshots, research, and the native 86Box benchmark harness.

## Run and validate changes

Use Node.js 24 and Python 3.12 or later. Follow the [local setup](README.md#run-locally) to prepare the demo media.

```sh
npm ci
npm test
python3 scripts/test-media-import.py
python3 scripts/test-pcem.py
npm run build
git diff --check
```

For emulator or media changes, run the [browser checks](docs/compatibility-audit.md) against the affected engines with the prepared collection. Boot the guest, exercise the changed workflow, and check the result inside the guest. Include disk replacement, eject, or session resume when the change touches those paths. For performance changes, record the workload, emulator revision, and before-and-after measurements.

## Code quality and AI assistance

- Read the applicable `AGENTS.md` files and existing tests before editing. Trace the affected workflow from the UI through the emulator adapter and storage.
- Match the surrounding JavaScript style, use four-space indents in Python and NASM, and keep engine-specific behavior in its adapter. Reuse existing media validation and persistence code.
- Keep changes focused. Verify generated code and external API assumptions against the pinned dependency. Preserve compatibility with existing guest images and browser saves.
- Add a regression test when changing behavior. In the pull request, describe what you ran and identify paths you could only inspect.
- Keep private hostnames, paths, credentials, ROMs, and proprietary installers out of commits. Review staged changes and scan them with `gitleaks git --staged --redact=100 --no-banner .`. Follow the [media and S3 release process](docs/netlify.md) for changes to the catalog or disk images.
- For production, verify access to both targets before pushing. Promote the same revision and reviewed media release to Netlify and the homelab using the [paired deployment check](docs/deployment.md).

## Pull requests

Use a short imperative commit subject. Describe the user-visible change, link related issues, and list verification results. Include screenshots for UI changes and guest output or benchmark measurements when they help reviewers reproduce the result.
