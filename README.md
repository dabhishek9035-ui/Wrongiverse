# Wrongiverse · V4 project builder

Describe a physics belief and Wrongiverse builds a saved, interactive 3D project. Make a prediction, run your model alongside the reference model, then compare the measurements. The reasoning coach can suggest another experiment when different explanations predict the same outcome.

![Hand vs Wall showing the student and reference force meters at the same instant](docs/impact-comparison.png)

[Implementation roadmap](WRONGIVERSE_ROADMAP.md) · [Evaluation protocol](PILOT.md) · [V3 experiments and results](RESEARCH.md)

## Start on Windows

Use Node 22.13 or newer, Python 3.12 and a WebGL 2 browser. From the project directory in PowerShell run

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run dev
```

Open [the observatory](http://127.0.0.1:3000). Next.js proxies /api to [FastAPI](http://127.0.0.1:8765/docs) on port 8765. Both processes stop with Ctrl+C. Restart after changing Python or environment variables.

## First session

1. Choose **Build from a belief**. Enter “When I punch a wall, my hand feels more force than the wall.” Select **Generate project**. The app assembles a gloved striker, supported wall, contact model and force sensors. The new [Hand vs Wall project](docs/hand-vs-wall.png) opens automatically.
2. Check the objects and the selected rule. Since the sentence gives no numbers, the project assumes a 1 kg test mass moving at 3 m/s and a force ratio of 1.6. Adjust these illustrative values or change the contact surface.
3. Choose **Compare** and **Inspect reference peak**. Both views pause at the same physical time. For the default brick setting, the hypothetical hand and wall readings are 884.9 N and 553.1 N. The reference reads 764.9 N on both sensors, in opposite directions.
4. Select **Test my belief** to record a prediction and explanation. The report includes the peak of each curve, a signed force plot and the reasoning coach. The two worlds can reach their own peaks at different times.
5. **Save changes** updates the current project. Open **Projects** to return to it or create a second one. Try “When a truck hits a car, the heavier vehicle exerts more force.” The [resulting scene](docs/truck-vs-car.png) has two movable scale vehicles. Earlier trials retain their settings.

The [observatory](docs/observatory-v3.png) also provides four starting stations. Drag the map, move with the arrow keys or select one from the header. **New station** resets working configurations and changes the layout seed. Save any edits you want to keep first.

| Lab | Suggested trial | Reference outcome |
|---|---|---|
| [Impact](http://127.0.0.1:3000/#impact) | Change a wall from brick to foam | The softer contact lowers the peak and increases contact time. The two contact forces remain equal in magnitude. |
| [Gravity](http://127.0.0.1:3000/#gravity) | Drop 1 kg and 5 kg spheres from rest at 20 m in vacuum | Both arrive at 2.019 s. The default alternative gives 2.019 s and 1.350 s. |
| [Motion](http://127.0.0.1:3000/#motion) | Push 1 kg and 2 kg carts with 4 N for one second at zero friction | Three seconds after release they still move at 4 and 2 m/s. Total distances are 14 m and 7 m. |
| [Pendulum](http://127.0.0.1:3000/#pendulum) | Change bob mass alone, then quadruple one length | Mass alone has no effect. Quadrupling the length doubles the period. |
| [Orbits](http://127.0.0.1:3000/#orbit) | Compare semi-major axes of 10,000 km and 20,000 km around one planet | A completes about 2.83 turns in the time B takes for one orbit. |

- **Edit** interprets a belief within the current lab. Include units for explicit settings such as “2 and 8 kg from 12 m in vacuum.” Review the controls before running the experiment.
- **Compare** synchronizes both worlds and timeline controls. **Test my belief** saves a prediction, shows the measured outcome and suggests a follow-up. Only the multiple-choice prediction updates hypothesis weights. A written explanation can suggest a different test without counting the same prediction twice.
- In Gravity, choose **Fit a law to my predictions** and then **Discover equations**. Try the sample data, compare training and held-out error, and confirm the supported law. New equations and ambiguous fits stay in the report.
- **Share** opens a read-only **Viewer** link for the same local server. Try it in a second tab. The host controls playback. Ending the session, changing rooms, restarting the API or losing the host heartbeat for 45 seconds invalidates the link. A loopback link works on this computer only.
- **Advanced settings** lets the gravity and pendulum labs copy a mass-dependent gravity law and the same masses. This is a snapshot. Later edits stay in their own lab. The track tests horizontal forces independently.
- **Save** creates a versioned snapshot, including its layout seed. The notebook restores settings for replay. Previous trials retain their original predictions. A different transfer problem unlocks after 24 hours. The review appears in the notebook on a return visit.
- **Account** creates a local profile. Guest and account notebooks stay separate. Use the notebook to export JSON and remove records. Account settings control retention, pilot participation and permanent deletion.

## Models and assets

The [Blender gravity preview](assets/GravityLab.blend) and [exported deck](public/deck.glb) supply the V1 drop stage. React Three Fiber builds the observatory, tracks and pendulum apparatus from shared primitives at runtime. The map previews use simplified geometry. The gravity asset loads only when entering that room. Drag in a lab to orbit. Use the recenter button to restore a guided view.

The layout generator uses predefined mounts and clearance limits. The seed influences connector positions, lighting trim and planetary terrain. Display sizes, travel distances and heights are scaled for visibility. Both models share a cart distance scale. Ground labs use SI units. Orbital distances use kilometres and periods use minutes.

- Gravity uses an analytic fall from rest at 9.81 m/s² with optional quadratic drag, air density 1.225 kg/m³ and sphere drag coefficient 0.47. The alternative scales acceleration by a power of mass relative to 1 kg or radius relative to 10 cm.
- Motion uses horizontal sliding resistance μg, a finite constant push and a three-second coast. The coefficient represents effective friction, with the same threshold at rest. Carts cannot reverse from friction alone. Alternative laws add constant slowing, remove friction or halt instantly.
- Pendulums are undamped point masses on massless strings. The period includes the finite-angle correction. The browser uses the arithmetic-geometric mean and a sampled dimensionless trajectory. Python verifies periods using SciPy's complete elliptic integral. The alternative mass law scales the period by the mass ratio raised to −k/2.
- Orbits uses two independent test satellites around a spherical planet. The browser solves Kepler’s equation at the selected time, including during scrubbing. One playback spans one orbit of the slower reference satellite. The planet surface is generated in a shader and the spacecraft are enlarged for visibility. [See the orbital sandbox](docs/orbits.png).
- The [impact solver](app/impact.ts) models an isolated, one-dimensional elastic collision. A linear spring gives a contact force proportional to compression. The reference applies equal and opposite forces. Hypothetical rules can assign different multipliers to the forces, changing the motion too. The fixed wall has an external support. Force presets, object sizes and visual compression are illustrative. The model does not estimate injury, damage, rotation or fracture.
- Python checks the browser measurements for both worlds when submitting a prediction. The simulation clock slows during contact, with zero milliseconds at first touch. [The 3D renderer](app/ImpactView.tsx) samples the same motion during play, pause, scrubbing and shared playback.

## Project generation and limits

The interpreter chooses a supported law. For collisions the [scene designer](api/designer.py) also chooses the striker, target and surface. The app offers seven striker types, six target types and four surface presets. The [project builder](api/projects.py) checks inputs and evaluates both models before the notebook saves the project. The renderer constructs geometry locally from these parameters. No model-generated code runs.

The current solver families cover collisions, falling, cart motion, pendulums and satellite orbits. Unclear or unsupported requests can trigger a clarification. A new physical interaction still requires a tested solver. Generated projects use private notebook links that only resolve in the same guest browser or signed-in account. Use **Share** for temporary read-only playback.

## Data and AI

Without a key the server uses local rules and feedback. To enable the agents on a new installation, copy `.env.example` to `.env.local` if missing, set `OPENAI_API_KEY` and a compatible `OPENAI_MODEL`, and restart. Keep the key server-side. **Build from a belief** shows configuration status. **Check** makes a small live request. API calls can incur charges.

The interpreter sends the belief text to OpenAI. Collision projects can send the same text again for scene design. **Explain** sends the reason, prediction, verified reference details and proposed test conditions. A follow-up can include your question, the fictional rule and previous coach reply. The Moon reflection can also request a follow-up. Avoid identifying information. Requests use the Responses API with `store: false` and [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs). The server validates model selections and computes measurements independently. The app identifies local fallbacks on the interpreter and coach when a provider request fails.

Shared playback stores only the setup, layout seed and playback controls in one API process. Anyone with the viewer link can see the shared simulation until it ends. The link excludes the host token, written reasoning and notebook.

Guest records use browser storage. V4 extends the V2 notebook format with project records and converts supported V1 history on first use. The old server trial database is separate and has no account ownership data. The current user interface does not use the legacy /predictions endpoint.

Account data is in observatory.sqlite, configurable with WV_DB. Passwords use Argon2. The local service issues a seven-day HTTP-only session cookie. Records expire on the next database access after the selected 7, 30, 90 or 365 days. Account deletion removes the profile, sessions and records. Exports remain on the user's device. Research participation is optional and off by default.

This is a local development setup. Keep it on loopback. A public deployment would need HTTPS, secure cookies, abuse controls, recovery procedures and a data protection review before student use.

## Verification

- npm.cmd test runs the Python and TypeScript suites.
- npm.cmd run test:browser uses Chrome and both running services. It creates a disposable account, checks save and reload, then deletes the test account. Screenshots are in tests.
- npm.cmd run build builds the frontend.
- npm.cmd run pilot runs deterministic simulated learners. See [PILOT.md](PILOT.md) for the limits of those results.
- npm.cmd run policies compares three policies offline. See [RESEARCH.md](RESEARCH.md) for the results and optional PySR command.
- Browser tests mock language responses by default. To test project generation and coaching with live OpenAI requests, run `$env:WV_LIVE_TEST='yes'`, then `node tests/v4.mjs` and clear the switch with `Remove-Item Env:WV_LIVE_TEST`.
