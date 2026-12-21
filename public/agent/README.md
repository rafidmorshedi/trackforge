# TrackForge local agent kit

Use Node.js 22+ (or a compatible browser ES-module runtime). Download `engine.mjs` and `cli.mjs` into the same directory; the PDF tool also needs `report.mjs`. All are self-contained bundles, no npm dependencies, API key or backend needed. Review code and compare SHA-256 checksums in `manifest.json` before execution. Files and links are relative to this static website. Keep the version of all files consistent. The engine uses the exact analysis and optimisation functions used by the UI.

```sh
node cli.mjs --help
node cli.mjs get_example_project > project.json
# Edit the project, including actual load, geotechnical, limit and cost assumptions.
# Wrap the complete project in the request structure, as in example-request.json.
node cli.mjs validate_project example-request.json
node cli.mjs analyse_design example-request.json > analysis.json
node cli.mjs optimise_track example-request.json > optimisation.json
node cli.mjs get_unit_rates example-request.json > rates.json
node cli.mjs generate_design_report example-request.json design-report.pdf
```

Use `-` instead of the request file to read JSON from standard input. `generate_design_report` with an `objective` runs the search and reports the feasible selected optimum; without that field it reports the current design, including any failed checks. If there is no feasible candidate, the optimum report command exits with an error. All other tools print JSON to stdout and errors to stderr.

The scriptable interface: `import {invokeTool} from './engine.mjs'; const result = invokeTool('analyse_design', {project});` or `import {generateDesignReport} from './report.mjs';` for PDF bytes. `tools.json` describes local tools; it is not an HTTP API or remote MCP endpoint. In an external agent, use its existing code-execution environment or write a local MCP adapter that calls these exported functions. URL-only agents without execution capability cannot perform calculations.

Inputs are complete schema-1 project JSON, not partial patches. Field units and schema are in `project.schema.json`; the example is not an approved basis of design. The validation result distinguishes project validity and optimisation-grid validity. Optimisation returns both best cost candidates, the shortest-cost shortlist, search counts and a full calculation for the selected design in `result`, or null when none is feasible. `includeCandidates: true` returns all candidates (up to 100,000). JSON serialization represents nonfinite numbers as null; inspect status, errors, and governing checks. Never interpret null utilisation as zero.

The method is selected OP35 vertical-track screening and labelled approximations, not compliance verification. No project data is sent to a TrackForge server. A separately operated AI agent may process data under its own policies.
