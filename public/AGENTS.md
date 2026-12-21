# TrackForge — agent instructions

TrackForge is a static preliminary railway track design and cost optimisation application. No hosted calculation service, authentication API, or remote MCP transport is required or provided. Execute the published JavaScript locally in an approved sandbox. Never infer a project-approved design from the demonstration inputs.

## Discover the tools
- [Download complete agent kit (ZIP)](agent/trackforge-agent-kit.zip)
- [Executable kit and instructions](agent/README.md)
- [Version and checksums](agent/manifest.json)
- [Machine-readable tools](agent/tools.json)
- [Project schema](agent/project.schema.json)
- [Example project (illustrative)](agent/example-project.json)
- [Example tool request](agent/example-request.json)
- [Shared engine](agent/engine.mjs)
- [CLI](agent/cli.mjs)
- [Optional PDF module](agent/report.mjs)

## Workflow
1. Resolve the links relative to this document. Download the engine and CLI to the same folder; optionally download the PDF module. Review the code before execution and verify checksums using the manifest.
2. Read the project schema and example. Request missing design inputs, allowable limits, geotechnical properties and rates or clearly record any demonstration assumptions. Never modify the engineering checks to force an apparently passing result.
3. Validate the full project. Assess the baseline. Run a bounded optimisation only if the grid and project pass validation.
4. Report both cost optima, governing checks, costs and unit rates, design configuration, inputs, equations, substitutions and limitations. If no candidate meets model limits, state that plainly. Do not recommend a failing candidate as compliant.
5. Provide the updated project JSON for import into the app and a PDF if requested. Link the model/version and document all assumptions.

See [the kit README](agent/README.md) for exact commands. Access to a private host requires its own permissions; a public GitHub Pages release makes the static files accessible to external agents.
