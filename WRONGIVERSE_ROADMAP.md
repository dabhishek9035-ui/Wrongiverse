# WRONGIVERSE implementation roadmap

WRONGIVERSE lets students explore the consequences of a belief, predict what would happen in a controlled experiment, and compare their prediction with a verified physics model. The central challenge is distinguishing different explanations that produce the same answer.

**Start with one configurable gravity chamber.** A universe consists of physical laws, initial conditions, objects and permitted interactions. The chamber is one place to observe that universe. Two identical chambers can represent different universes, and several rooms can share the same laws.

## Release map

| Release | Student experience | World generation | Evidence needed to advance |
|---|---|---|---|
| V1 · Working prototype | Describe a belief, explore it, predict, compare and explain | One authored chamber assembled with configurable apparatus, objects and physical laws | A complete, reproducible session that distinguishes competing explanations |
| V2 · Learning platform | Move between connected labs, revisit experiments and test a belief in a new setting | Procedural layouts assembled from reviewed modules with shared rules | Multiple validated labs, reliable saved sessions and a pilot evaluation |
| V3 · Research platform | Propose a new relationship and investigate it across larger environments | Constrained equation discovery and procedural environments built around validated experiments | Independent validation of new models and measured benefit from adaptive teaching |
| V4 · Project builder | Enter a belief, open a generated 3D project, save edits and revisit trials | The interpreter selects a law and the scene designer combines supported objects and material presets | Verify object roles, measurements, replay and access controls before expanding the available models |

The sequence is dependency-driven. The V1 schedule assumes four full-time contributors and six weeks. V2 and V3 have milestone gates because their scope depends on pilot results. All performance and quality thresholds below are proposed targets.

## The first session to build

1. A student says, “A stone lands before a feather because heavier things fall faster.”
2. Ask whether they expect the same result without air. Record the prediction and reason before providing hints.
3. If they expect a mass effect, offer an explicit interpretation. For example, doubling mass doubles acceleration. Let them confirm, change it or leave the exact relationship unspecified. Label any illustrative choice.
4. Assemble the chamber. Let the student change mass, release height and air settings, then drop, pause and replay objects under the chosen law.
5. Keep several explanations open. Mass, size, air resistance and guessing could all explain an initial answer. Ask the student to predict a new controlled trial before revealing either outcome.
6. Run equal-radius spheres of different masses in a vacuum from the same height. Compare the student's model and the reference model on one clock. Highlight impact times and show the first visible divergence.
7. Ask why the results differ. Explain how gravitational force and inertia both scale with mass. Use an unseen case, such as a hammer and feather on the Moon, to check whether the reasoning transfers.
8. Save the original belief, confirmed assumptions, trials, revised explanation and unresolved questions. Keep predictions made before teaching separate from later evidence.

If the student's original explanation is correct, let them test it. If a request is unsupported, identify the missing capability and offer the nearest supported experiment. Never silently replace a belief.

## Technical foundation

| Area | V1 choice and responsibility | Later expansion |
|---|---|---|
| Application | Next.js, React and TypeScript for navigation, controls and the session timeline. Zustand for shared state. Tailwind CSS for layout | Saved workspaces, accessible mobile controls and optional first-person navigation |
| 3D graphics | Three.js through React Three Fiber, Drei for camera controls, Blender and GLB/glTF for reusable assets | Modular room kits, instancing, level of detail and shader-based field visualization |
| Simulation | TypeScript mathematical models for free fall and drag. Rapier for rigid-body contacts and manipulation where needed | Constraints, carts, pendulums and specialized orbital solvers |
| Scientific UI | HTML labels, KaTeX for equations and Recharts for measurement plots | Linked graphs, uncertainty displays and cross-trial analysis |
| Backend | Python, FastAPI, Pydantic, NumPy and SciPy for validation, reference calculations and experiment ranking | SymPy for symbolic checks, PySR for research, workers for long-running jobs |
| Language model | One provider behind a server-side adapter with structured outputs for belief extraction, clarification and explanations | Compare providers on a labeled evaluation set before changing models |
| Storage | PostgreSQL with JSONB for versioned configurations and append-only trial evidence. Anonymous sessions initially | Supabase Auth, object storage for assets, research datasets with explicit consent |
| Testing and delivery | Vitest, pytest and Playwright. Vercel frontend, Railway API and managed PostgreSQL as proposed deployment defaults | Monitoring, asset CDN, automated evaluation and rollback |

Keep the browser responsible for interaction and physics frames. The backend validates configurations, independently checks outcomes and selects teaching actions. The language model can propose a structured interpretation. Only reviewed simulation implementations can run in a student session.

### Shared contracts

Agree on the following records before splitting implementation across the team.

| Record | Required contents |
|---|---|
| Belief | Original wording, concept, claimed relationship, conditions, uncertainty and student confirmation |
| Law definition | Stable ID, version, units, parameters, valid ranges, assumptions, compatible objects and reference tests |
| Universe specification | Schema version, environment, layout seed, asset versions, law IDs, parameters, objects, transforms, instruments and camera bounds |
| Experiment | Independent variable, controlled variables, release conditions, possible answers, measurement, diagnostic purpose and complexity |
| Trial | Frozen configuration, prediction, rationale, timestamps, actions, measured results, simulation version and comparison data |
| Student model | Candidate explanations, priors, response likelihoods, evidence history, posterior weights and teaching phase |
| Learning report | Initial belief, observed differences, revised reasoning, transfer response and remaining uncertainty |

Use SI units internally. Reject unknown law IDs, incompatible combinations, invalid dimensions, non-finite values, overlapping start positions and unreachable instruments. Store the resolved scene as well as its seed so later asset or generator changes can be detected.

### Service boundaries

- **Belief and universe service** accepts a statement, returns a clarification or a validated specification, and records the assumptions the student accepted.
- **Experiment service** generates feasible trials, predicts outcomes under each hypothesis, ranks candidates and records the selection rationale.
- **Session service** accepts predictions before revealing results, stores observations, updates hypotheses and returns the next action. Use trial IDs to prevent duplicate updates on retries.
- **Reference service** independently verifies the relevant measurements. On disagreement beyond tolerance, flag the run and suppress conclusions until the discrepancy is resolved.
- **Teaching service** receives verified measurements and approved concept notes. If the model is unavailable, use a reviewed explanation and allow local experiments to continue.

## V1 · Working prototype

### Scope

Ship one gravity chamber with mass, radius, height and air controls. Support mass-dependent acceleration, size-dependent acceleration, equal acceleration in vacuum and the belief that air never affects fall time. Include an unknown or guessing hypothesis. Keep the observatory, other laboratories and unrestricted equations outside the release gate.

### How Three.js builds the chamber

1. **Author a reusable shell.** Build the floor, walls, rails and release equipment in Blender. Export GLB assets in metres with named mounting points. Use simple invisible collision shapes. Start with geometric stand-ins so physics work can proceed before art is ready.
2. **Resolve the layout.** Select the chamber template, size its measurement grid, place release stations and reserve clearance for the largest allowed object. Validate visibility, camera framing and collision bounds before rendering.
3. **Create objects.** Generate spheres, platforms, rulers and arrows procedurally. Load complex apparatus from GLB. Keep radius, mass, material and collider separate so mass can change without changing appearance.
4. **Bind the active law.** Assign one motion solver to each object. For free fall, evaluate the selected acceleration and optional drag. Disable duplicate engine gravity when the custom solver owns motion. Define impact at first surface contact.
5. **Run the experiment.** Start with a fixed 1/120-second physics step and interpolate display frames. Record the initial state, input events and periodic snapshots. Reset restores the same trial. Editing a parameter starts a new trial.
6. **Render the comparison.** Clone the frozen initial conditions into independent simulations. Change only the law being tested. Use one renderer with two viewports, linked cameras and a common clock. Offer a ghost overlay when space is limited.
7. **Display evidence.** Generate motion trails, velocity vectors, a height scale and impact markers from measured states. Keep the student model and reference model labeled in text. Provide keyboard controls, reduced motion and a numerical results table.
8. **Manage resources.** Cache shared assets, dispose of trial-specific resources and reduce shadows or pixel density on slower devices. Keep the controls usable during asset loading.

### First physics model and test fixture

For a uniform field in vacuum, use downward acceleration magnitude **a = g × (m / m₀)ᵏ**. The reference mass m₀ makes the ratio dimensionless. The reference model uses k = 0. A student who confirms direct proportionality uses k = 1. A qualitative belief alone does not determine k.

For an independent check, release two equal-radius spheres from rest with their lowest points 20 m above the floor. Set g = 9.81 m/s² and m₀ = 1 kg. The expected contact time is √(2h/a).

| Mass | Reference model | Student model with k = 1 |
|---|---:|---:|
| 1 kg | 2.02 s | 2.02 s |
| 2 kg | 2.02 s | 1.43 s |

For air trials, use quadratic drag opposing relative velocity, with magnitude ½ρCᴅAv². Document the assumed air density, drag coefficient, projected area and still-air approximation. Validate against an independent calculation. Use spheres for quantitative comparisons until other shapes have reviewed models.

### Adaptive experiment selection

| Candidate trial | Hold fixed | What it helps distinguish |
|---|---|---|
| Different masses in vacuum | Radius, shape and drop distance | Mass-dependent acceleration versus equal acceleration |
| Different radii in vacuum | Mass, shape and surface clearance | Size-dependent acceleration versus equal acceleration |
| Same object in air and vacuum | Mass, shape and drop distance | Whether the student expects drag |
| Equal masses with different cross sections in air | Drop distance, atmosphere and shape family | Effects of area on drag |
| New objects in a lunar vacuum | Release conditions and local gravity within the trial | Transfer of the explanation to a new context |

1. Define what each hypothesis predicts for every candidate, including an uncertainty allowance. Start with documented provisional likelihoods.
2. Update hypothesis weights from the student's prediction and reasoning. Treat related statements as one piece of evidence. The simulator's outcome is evidence about the model, not evidence of what the student believed.
3. Estimate expected information gain as current entropy minus the probability-weighted entropy after possible answers.
4. Discard infeasible, repeated or visually indistinguishable trials. Among candidates meeting a diagnostic threshold, choose the simplest by changed variables, objects and duration. Otherwise choose the most informative feasible trial or ask for clarification.
5. Ask for a prediction before revealing the result. After teaching, use a fresh transfer question. End with uncertainty if the evidence remains ambiguous. Avoid presenting uncalibrated probabilities as a student grade.

### Six-week delivery plan

| Week | Main work | Exit check |
|---|---|---|
| 1 | Freeze contracts, build a basic chamber, implement reference and alternative free fall | Both rows of the physics fixture pass without an LLM |
| 2 | Add scene assembly, manipulation, measurement, air controls, pause and replay | A saved specification recreates the same experiment |
| 3 | Add extraction, clarification, validated law selection and unsupported-input handling | Several phrasings of the same belief create equivalent configurations |
| 4 | Add hypotheses, prediction capture, Bayesian updates and experiment ranking | Two students with the same first answer and different follow-up reasoning receive appropriate next trials |
| 5 | Add synchronized comparison, accessible controls, plots, explanations and transfer questions | A student completes the entire session without developer intervention |
| 6 | Validate physics, test failure cases, profile target devices, deploy and rehearse | Release checklist passes and a recorded session can be replayed |

### V1 release checklist

- [ ] Vacuum fall times are within 1% of analytic values across the supported range. Air trials meet a documented tolerance against independent reference calculations.
- [ ] A law change affects every eligible object. Identical models yield matching results in both views, including after reset and replay.
- [ ] Invalid configurations are rejected with an actionable explanation. Ambiguous, correct and unsupported statements have distinct paths.
- [ ] Test sessions cover correct reasoning, a correct answer for the wrong reason, conflicting answers and an unsure student.
- [ ] A missed API request cannot erase a prediction or count it twice. An unavailable language model leaves a usable manual experiment.
- [ ] Measure split-screen performance on named devices. Target 60 FPS on the reference desktop and 30 FPS in reduced-quality mode.
- [ ] The report distinguishes observation, explanation and transfer. A single correct answer cannot produce a mastery claim.

### Optional 48–72 hour demonstration

For a short event, use the same contracts with two masses, a vacuum chamber, a few reviewed law choices, three competing hypotheses and one follow-up experiment. Use local session storage and geometric assets. Preserve prediction capture, adaptive selection, synchronized comparison and the transfer question.

| Hours | Integration target |
|---|---|
| 0–18 | One working chamber with two gravity models and verified impact times |
| 18–36 | Belief interpretation, validated configuration and student prediction |
| 36–48 | Hypothesis update, next-trial selection and side-by-side replay |
| 48–72 | Explanation, transfer check, visual polish, fallback scenario and deployment |

## V2 · Learning platform

**Implementation status** · The [local prototype](README.md) includes the three interactive labs, seeded observatory, linked mass law, accounts and notebook. The [evaluation protocol](PILOT.md) separates synthetic checks from studies with students. V1 classroom feedback, hardware benchmarks, independent educator review and a real opt-in pilot are still open.

**Entry gate:** V1 passes its release checklist. Review failure cases and student feedback before expanding the lab library.

| Milestone | Implementation | Acceptance test |
|---|---|---|
| 2.1 · Reusable lab modules | Extract object factories, mounting points, measurement tools, law compatibility checks and camera presets from the gravity chamber | A second room can be assembled without changing the gravity implementation |
| 2.2 · Motion and inertia | Add carts, tracks, force applicators and adjustable friction. Compare coasting with a model that requires continuous force | A cart maintains constant velocity at zero net force. Removing a push isolates the competing prediction |
| 2.3 · Pendulums | Add adjustable length, mass, angle and local gravity. Include a mass-dependent alternative period | Verify small-angle periods against 2π√(L/g). Flag the small-angle approximation or use a nonlinear solver at larger angles |
| 2.4 · Connected observatory | Assemble rooms from a seeded layout, load nearby assets on demand and preserve compatible laws across rooms | A student can return to a saved room and reproduce its trials. Incompatible law combinations prompt an explanation |
| 2.5 · Personalization | Add accounts, saved universes, history, delayed transfer questions and parameter fitting from numerical predictions | A returning student can revise a belief without overwriting prior evidence. Ambiguous fits trigger a new question |
| 2.6 · Pilot evaluation | Build a reviewed question bank, calibrate response likelihoods and compare adaptive selection with a fixed sequence | Report transfer performance, trial count, completion, uncertainty and failure cases for both approaches |

### Procedural world generation in V2

Create a catalog of floor sections, walls, tracks, suspension frames, lights, stations and connectors. Each module declares its dimensions, attachment points, clearance, compatible instruments and supported experiments. Generate the experiment first, then select the smallest layout that fits it. Check reachability, sight lines, collision boundaries and device budgets. Fall back to a reviewed layout if assembly fails.

Use a central observatory for navigation. Allow free movement between stations and offer a guided camera during measurements. Keep a direct lab menu for students who prefer to skip navigation.

### V2 release checklist

- [x] Gravity, motion and pendulum labs each have reference tests, alternative models, diagnostic trials and separate immediate and next-day transfer questions. The same prompts repeat on later visits.
- [x] Seeded layout tests cover minimum and maximum pendulum dimensions, invalid combinations and fallback behavior.
- [x] Supported V1 browser history migrates to the V2 guest notebook. The legacy server database remains separate.
- [x] Local accounts have access controls, retention settings, export and deletion. Research participation is optional.
- [ ] Pilot results identify which misconceptions the model can distinguish and where it remains unreliable. Document outcomes before making learning-effectiveness claims.

## V3 · Research platform

**Local research preview.** The [V3 research notes](RESEARCH.md) document the implemented experiments, tests and limits. The app includes an orbital sandbox, a six-prediction gravity fit, an OpenAI interpreter and coach, and a read-only playback viewer. The learned policy and PySR worker run offline. Classroom calibration, independent subject review and promotion of new equations remain open.

**Entry gate:** V2 has reproducible experiments, a reviewed evaluation set and enough consented evidence to justify the specific research question. Treat each research track as independently optional.

| Track | Implementation sequence | Promotion gate |
|---|---|---|
| 3.1 · Equation discovery | Gather numerical predictions across several conditions. Fit known families first. Use constrained PySR when those fits fail. Check units, parameter bounds, singularities and held-out predictions with SymPy and numerical tests | A reviewer approves the candidate, the student confirms its meaning and an independent solver verifies behavior across the allowed range |
| 3.2 · Larger worlds | Introduce an orbital sandbox with separate physical and display scales. Generate planetary systems, instruments and stations from validated specifications. Stream only visible regions | Reference orbits meet declared error and conservation tolerances. The same law produces consistent behavior across supported scenes |
| 3.3 · Adaptive policies | Compare fixed ordering, information gain and a learned policy. Start with simulated learners. Reward unseen transfer and penalize unnecessary trials. Evaluate offline before a consented pilot | Adopt a learned policy only if it improves the predefined evaluation outcome without unacceptable regressions for learner groups |
| 3.4 · New domains | Package concept definitions, reference solvers, law families, object kits, hypotheses, experiment templates and assessment rubrics into domain modules | Each new domain passes independent subject review and the same reproducibility and teaching checks as mechanics |
| 3.5 · Immersive access | Prototype VR or shared sessions after desktop performance and accessibility are stable | Shared trials stay synchronized, roles are explicit and an equivalent desktop path remains available |

Complete text-to-3D generation is an optional research experiment. Generated scenery must remain separate from measurement geometry until scale, collision surfaces and instrument placement are verified. An open world is worth pursuing only when movement between locations helps test a belief.

### V3 release checklist

- [x] Novel equations remain isolated from the reference library. Only an unambiguous supported law can be applied after confirmation.
- [ ] Before promoting any new model, collect provenance, independent validation, subject review, validity limits and a rollback path. No novel equation has been promoted.
- [x] The gravity fit compares candidate equations on a held-out condition and keeps near-tied alternatives visible.
- [x] The learned policy runs separately from the application. The V2 selector remains active.
- [x] Research reports distinguish simulated learner results from observed student outcomes and disclose uncertainty.
- [ ] Evaluate classroom outcomes and accessibility with consent before extending the preview to a larger study.

## V4 · Project builder

**Implemented locally.** Choose **Build from a belief** or **Projects** → **New project**. The interpreter checks which model the claim describes. For a collision the scene designer assigns the moving body, target and contact surface. The server checks both sets of measurements. Saving creates a unique project in the guest or account notebook and opens it in the simulator.

| Track | Current capability | Next validation |
|---|---|---|
| 4.1 · Project generation | Existing four labs plus generated contact experiments with a saved seed, editable settings and a private link | Expand test cases for paraphrases, mixed units and conflicting claims |
| 4.2 · Scene composition | Seven strikers, six targets and four contact presets assembled in Three.js | Review more object combinations for alignment and visibility |
| 4.3 · Physics | One-dimensional elastic contact with a fixed support or moving target, plus three hypothetical force rules | Validate a dissipative model before offering permanent deformation or real material estimates |
| 4.4 · Teaching | Prediction, force meters, synchronized replay, signed force curves, coaching and follow-up experiments | Independently review the impact question bank and calibrate learner responses |
| 4.5 · Persistence | Revision checks on saved changes, separate guest and account records, export and removal | Test concurrent classroom use before public hosting |

### Reproducible example

Enter “Punching a wall puts more force on my hand than on the wall.” The [generated comparison](docs/impact-comparison.png) uses a gloved test mass, supported wall and two force sensors. With the illustrative defaults, choosing **Inspect reference peak** in Compare mode freezes the two worlds at the same instant. The learner’s model assigns the hand 1.6 times the wall force. The reference always gives both objects equal force magnitudes.

The current project builder uses a bounded set of validated models. General 3D contact, additional domains such as buoyancy and unconstrained text-to-3D generation remain future work.

## Ownership and first actions

| Workstream | Initial owner | First handoff |
|---|---|---|
| 3D environment and interaction | Member 1 | Chamber with named release points and camera bounds |
| Physics and measurement | Member 2 | Versioned law definitions, fixture results and replayable trajectories |
| AI and experiment design | Member 3 | Belief mappings, response likelihood table and ranked candidate trials |
| Application and persistence | Member 4 | Session flow, prediction capture, shared contracts and deployment pipeline |

At kickoff, agree on the two-sphere fixture, units, object IDs, trial lifecycle and expected outputs. Build the complete manual trial first. Once its results are reproducible, connect language input and adaptive selection to the same configuration.

## Engineering references

- [Three.js fundamentals](https://threejs.org/manual/pages/fundamentals.html) covers scene, camera and renderer responsibilities.
- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) documents loading reusable 3D assets.
- [Three.js cameras](https://threejs.org/manual/pages/cameras.html) includes rendering multiple views with scissor regions.
- [React Three Fiber introduction](https://r3f.docs.pmnd.rs/getting-started/introduction) describes reusable React components for Three.js scenes.
- [Rapier rigid bodies](https://www.rapier.rs/docs/user_guides/javascript/rigid_bodies/) documents body types, gravity scaling and forces.
