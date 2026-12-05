# brandsquad.github.io

Next.js App Router proof of concept built as a static export (`output: "export"`) and deployed to GitHub Pages via GitHub Actions.

## Local development

```sh
npm install
npm run dev
```

## Static build

```sh
npm run build
```

Outputs static files to `out/`.

## Deployment

Pushes to `main` trigger `.github/workflows/deploy.yml`, which builds `out/` and publishes it to https://brandsquad.github.io/.
