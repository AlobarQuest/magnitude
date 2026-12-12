# Local Mac trial

This branch is a fixed-version trial of Devon's fork. It is not enrolled in automatic upstream synchronization. Do not use the upstream installer: it downloads upstream binaries rather than building this checkout.

## Start

From this checkout, after the build below has succeeded:

```sh
bun scripts/trial.ts
```

Open <http://127.0.0.1:11101>. Keep the terminal open; press **Ctrl+C** to stop the trial. The app can download a model when you choose one. No model is downloaded by the launcher.

The launcher requires the native inference engine built from this checkout. A missing engine is an error, never a reason to download a replacement. It uses the built browser UI instead of Electron.

## Build prerequisites

- Apple Silicon Mac with Xcode command-line tools and the Metal compiler.
- Bun 1.4.2 and Rust 1.96.0 (the installed `stable` toolchain used for this trial). The upstream toolchain files still name 1.91.1; override them with `RUSTUP_TOOLCHAIN=stable` when rebuilding this trial.
- Locked dependencies installed after reviewing the branch's dependency and executable-download changes.

Start a clean build shell from the checkout (this excludes inherited API keys and startup files):

```sh
env -i HOME="$HOME" PATH="/opt/homebrew/opt/rustup/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin" TMPDIR=/private/tmp RUSTUP_TOOLCHAIN=stable CARGO_BUILD_JOBS=4 MAGNITUDE_DEV_REVISION_COUNTER=1 /bin/bash --noprofile --norc
```

Then run:

```sh
bun install --frozen-lockfile --ignore-scripts
MAGNITUDE_DEV_REVISION_COUNTER=1 bun run dev:version
bun packages/daemon-management/scripts/build-native.ts
RUSTUP_TOOLCHAIN=stable CARGO_BUILD_JOBS=4 bun run icn:build:release
bun run --cwd web build
```

Exit the build shell when finished. Cargo build scripts execute with that shell's permissions. Dependency lifecycle scripts are disabled during installation; the required local generators and native build scripts are run explicitly above. The catalog build downloads pinned model metadata and headers (not full model weights) into `~/.magnitude/cache`; runtime state remains in `.trial-data/`.

## Trial behavior

- Application data and default model storage use this checkout's ignored `.trial-data/` directory, with port `11101` on loopback. This does not replace the normal `~/.magnitude` installation.
- Each start disables automatic update downloads and remote network access in the trial configuration. Other trial preferences are preserved. Invalid configuration is reported rather than discarded.
- The child receives a small environment allowlist; API keys, BWS tokens, proxy credentials, `NODE_OPTIONS`, and shell-provided Magnitude overrides are not inherited.
- This is environment isolation, **not a filesystem sandbox**. The process runs as your macOS user and can access that user's files. Model discovery can find existing local model caches.
- Do not use Connections to change your normal coding-agent configuration unless you intentionally want that change. The launcher does not configure agents or enable launch-at-login.
- The fork defaults unattended update downloads off. An explicit setting can still enable them outside the trial launcher; keep using this launcher for the trial.

To inspect configuration, open `.trial-data/config.json`. To retire the trial, stop it and remove its checkout with Finder after deciding whether to preserve any downloaded models or chats. No background service is installed by these steps.

## Verification

```sh
bun test scripts/trial.test.ts packages/daemon-management/src/desktop-native/update-preferences.test.ts
```

Tests cover credential filtering, local-only configuration, preservation of unrelated settings, private file permissions, malformed configuration, symlink refusal, missing engine preflight, and update defaults. Passing tests do not establish that every dependency or model file is safe.

## Security review results

The fork disables inherited GitHub Actions and contains no upstream sync automation. The build requires SHA-256 verification of reviewed ripgrep archives, and ACN cannot fall back to an upstream inference executable.

The dependency pass reduced distinct JavaScript advisories from 110 to 32. The remaining high/critical matches examined belong to test/code-generation tooling or the Pi integration; no source import path was identified from the trial serve/local-inference path. Other advisory features have not all been proven unreachable. Do not interpret this as an advisory-free application; keep this trial to local model inference and the browser interface. See `docs/security/trial-audit.json` for the recorded advisory results.

The final OSV check matched five Rust packages: four maintenance notices and PyO3 vulnerabilities. PyO3 is not in the Mac inference service's normal/build dependency graph. The previously matched Rust runtime vulnerabilities were updated to patched versions.

Verification on this Mac: Bun 1.4.2, Rust 1.96.0, M4, 24 GB unified memory. The ACN suite passed 531 tests; update lifecycle/preference tests passed 31 tests. Launcher and archive-integrity regressions also pass. No inference-quality or generation-speed claim is made before selecting and running a model.

The optimized native engine was built successfully on this Mac. Live checks returned HTTP 200 for health, browser UI, its JavaScript bundle, and `/inference/v1/models`; health reported Metal with Apple M4. The listener was verified at `127.0.0.1:11101`, and Ctrl+C stopped the trial with exit code 0. No full model weights were downloaded.
