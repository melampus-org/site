# melampus.dev

The website of Holden Untangle. In the age of AI, the bottleneck is understanding. Let's untie it together.

- The site is the `docs` folder: plain files, no build step and no packages.
- Vietnamese is at `/` and written first. English is at `/en/` and follows it, so change both pages together.
- `node --test` checks every page before a change is merged. It needs Node 20 or newer and installs nothing.
- To look at it on your computer: `python3 -m http.server -d docs 8000`, then open http://localhost:8000.

Found a security problem? See [SECURITY.md](SECURITY.md).

The font is Be Vietnam Pro, under the [SIL Open Font License](docs/fonts/LICENSE.txt).
