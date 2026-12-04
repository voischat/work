# weila-work-web

The enterprise console. Development, stack and verification guidance lives in
[AGENTS.md](./AGENTS.md).

## Release

Releases are tag-driven. From the repository root, `pnpm release` bumps the
version, commits, tags `vX.Y.Z` and pushes. `.github/workflows/release.yml`
then runs the SDK tests and typecheck, checks the tag against the package
version, and attaches `weila-work-web_X.Y.Z.tar.gz` (the contents of
`apps/website/dist` at the archive root) to the GitHub Release.
