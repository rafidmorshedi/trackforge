# Validation record

Unit tests include beam Green function, traffic arithmetic, load scaling, constraints, finite-grid rankings, PDF and DXF generation. Desktop/mobile Playwright workflow tests are included. These are regression checks for the implementation, not independent engineering validation, reproduction of worked designs, or certification. See METHOD.md for outstanding engineering work.

## Release 0.1.0 checks

- 9 numerical/export unit tests passed.
- Production TypeScript and Vite build passed.
- 2 Chromium/Playwright tests passed: desktop workflow, optimisation and actual PDF/ZIP/JSON download, project autosave; mobile navigation and horizontal-overflow check.
- Production-build browser smoke test: no uncaught page errors, default grid evaluated 5,184 configurations, 22 within implemented limits, in approximately 2.4 seconds in the test environment. Runtime varies with CPU, traffic and grid dimensions.
- Generated example PDF checked as a 14-page A4 PDF; selected candidate 54E1/concrete, spacing 550 mm, ballast 250 mm, capping 100 mm and fill 0 mm, capital estimate 802.95 AUD/m (illustrative assumptions). Original demo configuration exceeds several screening limits, so cost comparison is not evidence of actual savings.
- Example output: examples/sample-project.json and examples/sample-design-report.pdf. The project JSON describes the selected candidate; the PDF records the search. These are illustrative results, not design recommendations.
- Not run on GitHub Actions in the user's repository yet. The deployment workflow is included.

## Release 0.2.0 checks

- 11 numerical and export tests, including reproduction of controlling beam response values and TeX coverage for all trace equations with multiple traffic classes, optional models and additional ground strata.
- Production TypeScript/Vite build and 2 Playwright integration tests passed.
- Revised A4 engineering design note checked by rendering all pages, including vector TeX formulas, worked substitutions, tables, figures, page numbers and contents.
- The model equations, selected candidate and screening limitations remain unchanged. The report records additional sample-location metadata for auditability; its presentation does not constitute new independent engineering validation.

## Release 0.3.0 checks

- Every engine equation includes a nonempty parameter register with typeset symbols, adopted values, units and source/adoption rationale, including optional cyclic and fatigue models.
- Custom input regression covers changed axle loads, dynamic factor, fixed track modulus, catalogue prices, layer costs and shared material rates.
- All catalogue options and shared cost assumptions are enumerated in the PDF optimisation rate schedule and exported separately as CSV.
- 12 numerical/export tests and 2 browser integration tests passed; TypeScript and production build passed. Example regenerated through the production browser.
- Presentation and exports changed only; the model and its independent validation status are unchanged.
