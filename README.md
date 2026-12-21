# TrackForge

**Live application:** [TrackForge on GitHub Pages](https://rafidmorshedi.github.io/trackforge/) • [Agent instructions](https://rafidmorshedi.github.io/trackforge/AGENTS.md)
Browser-only railway track **concept screening and cost optimisation** studio built with React, TypeScript and Mantine. Define custom loading, materials and costs, then compare alternatives and audit the calculations.

**Not a validated engineering design or compliance tool.** Do not use the example project or results to approve construction or operations. Have calculations independently checked by competent railway and geotechnical engineers against current project and network requirements.

## Run locally

Requires Node.js 24 (or a compatible Vite-supported version).

    npm ci
    npm run dev

Open the URL printed by Vite. Test and build the production static site:

    npm test
    npm run build
    npm run preview

End-to-end tests:

    npx playwright install --with-deps chromium
    npm run test:e2e

On a system with existing Chromium, set CHROMIUM_PATH to its executable. See docs/VALIDATION.md for validation scope and known gaps.

## Publish on GitHub Pages

1. Create an empty repository (e.g. trackforge). Extract this archive and change into its root (where package.json lives).
2. Commit the source, including the hidden .github directory and package-lock.json. Replace the URL below with your repository URL.

       git init -b main
       git add .
       git commit -m "Initial TrackForge release"
       git remote add origin https://github.com/YOUR_USERNAME/trackforge.git
       git push -u origin main

3. In Settings → Pages, select **GitHub Actions** as the source. The included workflow runs tests and publishes dist/. If necessary, manually trigger the workflow after enabling Pages.
4. Visit https://YOUR_USERNAME.github.io/trackforge/ once deployment succeeds.

Vite uses a relative base path, so the app works under a repository subpath or custom domain. No database, server, API keys, remote calculation service or authentication required. GitHub Pages availability for private repositories depends on account plan.

## Features

- Traffic: custom classes, axle loads and axle patterns, gross annual tonnage, annual growth, speed metadata and dynamic factors.
- Track: editable rail/sleeper catalogues, section properties, spacing, ballast, capping and structural fill.
- Geotechnical inputs: layer moduli, allowable pressures, spread angles, measured or estimated track modulus, optional site strata.
- Criteria: rail bending, displacement, seat loading, sleeper bending, bearing pressure, formation layer pressure, overlap and minimum depth/width. Optional fatigue and cyclic-deformation proxies, disabled by default.
- Costs: user-supplied capital rates, maintenance and simple discounted lifecycle cost.
- Optimisation: exhaustive finite grid across catalogue entries and geometric dimensions (cap 100,000 combinations). Web Worker isolates solver work from UI. Best capital and lifecycle costs among candidates within implemented checks only.
- Reports: in-app equation notebook with formulas, units, substitution and provenance; engineering design-note PDF with vector TeX equations, parameter-by-parameter definitions, adopted values and source/adoption rationale, worked calculations and full optimisation rate schedule; design ZIP with PDF, editable project JSON, audit JSON, editable TeX equation and parameter JSON, optimisation rates CSV, schematic DXF, and search CSV if optimisation was run.
- Data control: calculations and exports in browser, recent valid project saved in localStorage. Download JSON for durable backup. Clear browser storage to remove saved data. Import trusted project files only.

## Method and scope

Based on Neil Doyle (1980), Railway Track Design: A Review of Current Practice, Bureau of Transport Economics Occasional Paper 35, from [BITRE](https://www.bitre.gov.au/resource/rail/railway-track-design-review-current-practice).

The publication primarily covers track above formation. Code implements selected OP35 bending and sleeper equations and Schramm minimum ballast overlap depth. Pressure spread and series-spring ground models are derived approximate screening expressions. No full OP35 implementation or validation against worked examples. See [method documentation](docs/METHOD.md).

No asphalt-specific mechanistic model, complete modern multilayer stress-strain model, full Li–Selig formulation, automatic dynamic load model, lateral or longitudinal load design, drainage design, fatigue validation or certification of network compliance. Default ground, price, capacity and allowable values are examples, not standards. Rail preview and DXF are schematic.

## Architecture

| File | Purpose |
|---|---|
| src/model.ts | Types, example inputs, validation and project schema |
| src/engine.ts | Deterministic vertical track and cost calculation engine |
| src/optimizer.ts | Finite search and ranking |
| src/optimizer.worker.ts | Worker-side computation and progress |
| src/report.ts | Local engineering design note, JSON, DXF and CSV/ZIP |
| src/report-model.ts | Equation presentation and numerical substitutions from engine trace |
| src/report-parameters.ts | Symbol definitions, adopted values, provenance/rationale and full optimisation rate schedule |
| src/report-math.ts | Vector TeX equation rendering using MathJax |
| src/App.tsx | Mantine guided five-step workflow |
| src/Diagram.tsx | Live schematic and bending-response plot |
| tests/ | Analytical and browser integration tests |

UI: React, TypeScript, Mantine, Tabler icons, KaTeX, Vite. PDF: jsPDF, autotable, MathJax vector TeX and embedded DejaVu fonts (license in src/report-fonts). ZIP: JSZip. No analytics or telemetry.

## License

MIT for original TrackForge code. Dependencies and referenced publications remain subject to their own licensing and attribution terms. The paper is linked, not bundled. The MIT license does not warrant engineering suitability.

An illustrative optimised project and generated engineering design report are in [docs/examples](docs/examples). See [validation record](docs/VALIDATION.md) for test results and caveats.

## External AI agents (static, no server)

The **AI agents** panel includes copyable prompts, a shareable instructions URL and downloadable resources. After `npm run build`, all resources are in `dist/agent/` and `dist/AGENTS.md`. GitHub Pages serves them as ordinary static files, including under repository subpaths. External agents need access to the site and an approved execution environment; the static site is not a remote MCP endpoint.

Use `node dist/agent/cli.mjs --help` for tools or import `dist/agent/engine.mjs` to call the exact shared engine. The optional `report.mjs` emits the same typeset design PDF used by the UI. Browser-native WebMCP tool registration is feature-detected and experimental; the local kit is the portable alternative. The agent pathway does not change the engineering model or turn screening results into certified designs. See [agent instructions](public/AGENTS.md) and [CLI guide](public/agent/README.md).
