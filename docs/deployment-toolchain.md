# Deployment toolchain

Use Bun 1.4.4, declared in both `packageManager` and `engines.bun`.
Keep Node.js 22.13+ installed: Bun manages dependencies and runs package scripts,
while Next.js, Playwright, and repository Node scripts retain their Node runtime.
When upgrading Bun, update both manifest fields and the onboarding instructions,
then verify frozen installation, lint, unit tests, browser smoke tests, and build.
Use `bun run test` for the release gate; `bun test` is Bun's own test runner.

`bun run deploy:prod` synchronizes environment variables, applies pending
migrations, and deploys. Environment sync and deployment use the pinned local
Vercel CLI through `bun run --no-install vercel`, which fails if it is missing
instead of fetching another version. Install development dependencies first.
`vercel.json` explicitly uses `bun install --frozen-lockfile` and `bun run build`.
The application continues to use Vercel's Node runtime.

The first Bun deployment on 2026-11-14 exposed missing `bin` metadata in the
converted lockfile: installation succeeded, but `next build` failed with
`next: command not found`. Existing pnpm executable wrappers had hidden the
problem locally. The executable mappings for 71 packages were restored from
the installed manifests for their exact locked versions, without changing
versions, integrity hashes, dependencies, or script permissions. A frozen
install must recreate the CLI links even when `node_modules/.bin` is absent;
verify this after future package-manager migrations.

## Migration from pnpm

`bun pm migrate` converted the pnpm lockfile and moved workspace overrides into
`package.json`. `bun.lock` is now the only dependency lockfile; dependency ranges
and existing locked versions/integrity hashes were retained. Use
`bun install --frozen-lockfile` for checkouts and CI. To change dependencies, use
`bun add` / `bun remove` / `bun update` and review the resulting lockfile diff.

The following installation controls remain in `bunfig.toml` and `package.json`:

- A one-day minimum release age: `minimumReleaseAge = 86400` (seconds).
- All installation lifecycle scripts are disabled with `ignoreScripts = true`.
  `trustedDependencies: []` also opts out of Bun's default trusted package list.
  Published artifacts currently work without hooks. Review a hook before
  changing either setting; never enable all scripts just to pass installation.
- Runtime dependency auto-install is disabled with `auto = "disable"`.
- Overrides preserve `@vercel/functions@3.7.6`, `chokidar@^4` at `4.0.1`,
  `@swc/core@1.15.47`, and `@vercel/oidc@3.8.1`. The selector on chokidar
  intentionally leaves incompatible major versions alone.

Bun has no direct equivalents for pnpm's `trustPolicy: no-downgrade`,
`trustPolicyExclude`, `blockExoticSubdeps`, or fail-on-unreviewed-hook policy.
The migration therefore preserves integrity pins and disables all hooks, but
cannot claim identical provenance/source enforcement. Review publisher
provenance, non-registry dependency sources, and new hooks during dependency
updates. Frozen installs do not replace that review. Do not add a bespoke
security scanner merely to imitate the removed policy; select maintained tooling
if automated provenance enforcement becomes a requirement.

References: [Bun installation and migration](https://bun.sh/docs/pm/cli/install),
[lifecycle scripts](https://bun.sh/docs/pm/lifecycle),
[configuration](https://bun.sh/docs/runtime/bunfig), and
[overrides](https://bun.sh/docs/pm/overrides).

## Vercel CLI selection (2026-09-05)

Vercel 58.4.4 remains an exact development dependency. Before migration, an
unversioned one-off install selected 59.11.2 and failed pnpm's provenance downgrade
check. Registry metadata for 58.4.4 included provenance; that review motivated the
pin. Migration to Bun is not a reason to upgrade the CLI or its builder packages.

The earlier pnpm policy also accepted exact-version provenance exceptions for
`undici@5.29.0`, `next-auth@5.0.0-beta.32`,
`eslint-import-resolver-typescript@3.10.1`, and `semver@6.3.1`.
For undici, the registry ECDSA signature was verified on 2026-09-05 using Node's
crypto API and the registry public key, covering its name, version, and integrity.
That verified a registry signature, not provenance or a code audit. These are
historical review records; Bun does not enforce the former exception list.
