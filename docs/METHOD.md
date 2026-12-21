# Method and assumptions

Version 0.1.0. Concept-level analytical screening, not a detailed engineering design. Independently justify all project parameters and required limits.

## Source provenance

Neil Doyle (1980), *Railway Track Design: A Review of Current Practice*, Bureau of Transport Economics, Occasional Paper 35. [Official record](https://www.bitre.gov.au/resource/rail/railway-track-design-review-current-practice), [PDF](https://www.bitre.gov.au/sites/default/files/op_035.pdf).
Printed page numbers used below; PDF viewer pages are 23 higher. Individual indexed pages have been checked against the equations, but the full PDF was not available for complete review or Chapter 6 worked-example validation. OP35 confines its scope to the track above formation.

| Model | Reference / status |
|---|---|
| Rail bending kernel and beta | OP35 p.44 Eq.3.32; single-load peak Eq.3.33 (PDF p.67); superposition |
| Rail displacement | Derived standard infinite Winkler beam solution |
| Rail seat reaction | OP35 p.132 Eq.4.6 (PDF p.155); peak displacement, spacing and support factor |
| Sleeper rail-seat moment | OP35 p.153 Eq.4.19 (PDF p.176); end-bound support |
| Sleeper centre moment | OP35 p.157 Eq.4.23 (PDF p.180); uniform support, absolute value |
| Ballast overlap minimum | OP35 p.191 Eq.5.16 (PDF p.214); spread angle assumed equal to internal friction angle |
| Layer stiffness and pressure | TrackForge derived approximations, not literal OP35 or multilayer elastic solution |
| Fatigue and deformation | Optional illustrative user-calibrated proxies, not full fatigue or Li–Selig models |
| Costs and constraints | TrackForge derived, user-supplied limits and rates |

## Loading

Internally N, mm, MPa (N/mm²). Rail I (cm⁴) × 10,000; Z (cm³) × 1,000. Static wheel force P_s = m × 9.80665 / 2 for axle mass m in kg. Dynamic wheel force P = P_s × user impact multiplier. Equal wheel loads and axle masses within each class. Speed recorded; dynamic multiplier is independent. Design lifetime axle passages = annual MGT × 10^6 / tonnes per axle × sum of annual growth factors. Partial final year prorated.

## Beam and elastic support

Continuous foundation line-reaction k in N/mm², E in MPa, I in mm⁴. beta = (k/(4 E I))^0.25. For distance x relative to a point wheel load:

    M(x) = P/(4 beta) exp(-beta abs(x)) [cos(beta abs(x)) - sin(beta abs(x))]
    y(x) = P beta/(2 k) exp(-beta abs(x)) [cos(beta abs(x)) + sin(beta abs(x))]

Superpose all loads; sample axle extent plus six characteristic lengths each side, including every axle location. Finite sampling (up to 5,001 locations plus axles) may miss extrema. Independently check convergence. Vertical bending stress = maximum absolute moment / minimum section modulus. Seat force Q = k × spacing × maximum absolute displacement × user support factor. This is continuous tributary reaction, not discrete sleeper-support analysis.

Set measured k, or use approximate series springs. Layer compliance c_i = h_i/(E_i A_mid B_mid), with patch spreading by the layer angle. Include pad and subgrade seat compliances 1/k_pad and 1/k_soil (convert kN/mm to N/mm). Derive k = 1/(spacing × sum(c_i)). Starting one-seat patch = effective sleeper half-length × width; bearing fraction multiplies half-length. Natural layers are pressure-screened below formation but not explicitly modelled in spring stiffness. No Poisson, nonlinear or cyclic stiffness effects.

## Sleeper and formation

End-bound seat bending Q(L−g)/2; uniform-support centre bending magnitude Q(2g−L)/4; L sleeper length, g rail centres, Q rail seat force. Supplier/project capacities must match assumed support and sign. No sleeper shear or complete support-condition assessment.

Bearing pressure = 1000 Q/(A B) kPa. Spread patch A and B by 2 h tan(theta) each layer. Pressure amplified by heuristic overlap: ceil(B_z / spacing) longitudinal patches (min 1), two across if A_z exceeds rail centre distance. Assumes peak Q on every overlapping patch; not proven conservative for arbitrary conditions. Compare to user limits at layer interfaces.

Schramm overlap depth (spacing − sleeper width)/(2 tan(theta)), theta internal friction angle in OP35 (assumed same as input spread angle). Enforce maximum of overlap and user minimum. Capping/fill minima are user inputs. Ballast footprint assumes 1.5H:1V external slope.

## Cyclic screening

Peak elastic response depends on axle weight and geometry, not traffic frequency. Traffic changes lifecycle cost and enabled cumulative checks.

- Fatigue optional: D = sum[N/N_ref × (stress_range / stress_ref)^m]. User-calibrated S–N curve; one full sampled range per axle passage, no load-history counting, contact fatigue, weld or crack analysis.
- Deformation proxy optional: N_eq = sum[N × (r p_z / strength)^(m/b)], delta = a × N_eq^b × active depth. Requires cyclic test calibration; experimental, not Li–Selig.

## Cost and search

Rail cost = 2 × linear mass × supply rate. Sleeper, fastening cost = unit price / spacing in metres. Ballast = trapezoid area × rate. Capping, fill, optional fixed treatment = width × depth × rate. Add installation. Lifecycle adds annually discounted fixed/traffic maintenance and one-time renewal fraction. No physical deterioration, disposal, financing or overhead forecasts; common renewal fraction may preserve capital ranking.

Search enumerates catalogue and finite geometry grid without interpolation. Only candidates satisfying implemented checks and finite costs are classed within limits. No continuous global optimum or compliance certification.

## Required before engineering use

Validate OP35 examples, benchmark discrete support, stiffness and contact results, validate modern formation stress-strain and cyclic methods, include additional load cases, construction and current network standards, drainage, settlement, buckling/lateral/longitudinal effects, contact and wear; obtain independent professional review. Only exploratory comparison until complete.
