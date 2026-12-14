# Upgrade plan

| Order | Change | Exit criterion |
|---|---|---|
| 1. Data integrity | Compare migration and ORM indexes; inspect a copy of legacy SQLite before adding an additive revision. Detect duplicate PR keys before introducing uniqueness. Separate versioned deployment migrations from startup seeding. | Empty database and a restored representative copy upgrade; Alembic check passes; row counts and user-owned records survive. |
| 2. Online/offline contract | Scope hydration to the current user; sequence session creation and set writes; make retries idempotent and failed remote deletes visible. Use one stable ID mapping. | Delayed responses, account changes, offline logging and retries neither lose nor duplicate sets; browser and server totals agree after reload. |
| 3. Recommendations and guidance | Apply the same eligibility filters to normal, sparse and custom paths. Share contract fixtures between Python and TypeScript. Author level-specific setup, substitutions, progression and regression criteria. | Same profiles produce eligible plans in both modes; sparse inputs explain missing options rather than silently breaking constraints. |
| 4. Simulation | Pilot one licensed rig and one reviewed squat clip before expanding the catalog. Validate bone mapping, units, floor and prop contact, loop seam and camera views. Avoid substituting squat motion for unknown IDs. | A reviewer signs off on each supported exercise; missing assets produce an explicit fallback, not a misleading demonstration. |
| 5. Posture | Pin compatible model/WASM versions, handle download failures, and test annotated recordings across devices and viewpoints. | Per-exercise rep errors and low-confidence behavior measured against labeled ground truth; no counting when tracking is lost. |
| 6. UI, later | After data and teaching content are trustworthy, review hierarchy and accessibility across onboarding, planner and studio; profile bundle and GPU costs on mobile. | Approved designs and measurable accessibility/performance targets before visual implementation. |

Keep the existing SPA, API and data model. Introduce changes incrementally; validate on disposable databases before any user-data migration.
