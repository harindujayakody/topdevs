# Sri Lanka’s developer rankings | Brand kit v1.0
Final direction: concept 09, folded white and mint code brackets. Hand-constructed SVG interpretation of the selected preview.

## Start here
- `previews/Brand-Preview.png`: overview.
- `documentation/Brand-Guide.pdf`: visual standards, palette, fonts and web deployment.
- `logos/svg/`: editable vector logos and text-only, horizontal, single-line and stacked lockups; dark/light, plus monochrome mark. Wordmarks are outlined.
- `logos/png/`: transparent PNG exports.
- `web/public/`: copy into the site's public assets root. Includes ICO, SVG & PNG favicons, Apple touch icon, PWA any + maskable, social image and manifest.
- `web/examples/`: example head tags and CSS tokens. Copy variable TTF from fonts to public/fonts if using the optional CSS; relative OG URL is a placeholder, replace with absolute production URL.
- `fonts/`: Geist Bold 700 / Regular 400 / variable font + OFL license.
- `social/`: 1200 × 630 social preview for the site, and a 1280 × 640 one for the GitHub repository.
- `screenshots.mjs`: takes the main README's pictures of the live site. GitHub runs it every Monday and saves them to the `screenshots` branch.

## Usage
Preferred on dark UI: horizontal-dark.svg or mark-dark.svg. On light UI use horizontal-light.svg. Allow clearspace at least one ribbon stroke width; avoid stretching, rotating, recoloring inconsistently or adding shadows. Do not use text lockups at favicon sizes. Use the simplified flat dark-tile favicon SVG; ICO includes 16/32/48 sizes.
PWA maskable icons have a full-bleed background with the mark within a 40%-radius safe circle (measured maximum artwork radius 33.7% of canvas). The OS may crop outside this circle.
Use this package as assets, not a finished website. Adapt manifest id/start_url/scope and title, OG URLs to your deployment, test browser/platform icons after integration, and clear favicon cache if necessary. Used on the TopDevs site: see `app/` and `public/`.
Branding created as original exploration; before commercial publication, independently verify name and mark clearance. Inspired by the supplied visual direction, not a copy of a third-party brand.
