# Wrongiverse · V2 observatory

Wrongiverse lets you test a belief about physics in three interactive labs. Make a prediction, run your model alongside the reference model, then compare the measurements.

![Wrongiverse observatory with gravity, motion and pendulum stations](docs/observatory.png)

[Implementation roadmap](WRONGIVERSE_ROADMAP.md) · [Evaluation protocol](PILOT.md)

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

Drag the map, move with the arrow keys or select a lab from the header. New station resets the three working configurations and changes the layout seed. Save any experiments you want to keep first.

| Lab | Suggested trial | Reference outcome |
|---|---|---|
| [Gravity](http://127.0.0.1:3000/#gravity) | Drop 1 kg and 5 kg spheres from rest at 20 m in vacuum | Both arrive at 2.019 s. The default alternative gives 2.019 s and 1.350 s. |
| [Motion](http://127.0.0.1:3000/#motion) | Push 1 kg and 2 kg carts with 4 N for one second at zero friction | Three seconds after release they still move at 4 and 2 m/s. Total distances are 14 m and 7 m. |
| [Pendulum](http://127.0.0.1:3000/#pendulum) | Change bob mass alone, then quadruple one length | Mass alone has no effect. Quadrupling the length doubles the period. |

- **Edit** interprets supported beliefs. Review the proposed law, adjust its strength in Advanced settings, or fit a supported relationship from two numerical predictions. A fit is one possible interpretation, not a unique discovery.
- **Compare** synchronizes both worlds and timeline controls. **Test my belief** saves a prediction, shows the measured outcome and suggests an informative follow-up. Only the multiple-choice prediction updates hypothesis weights. Explanations are kept for reflection.
- **Advanced settings** lets the gravity and pendulum labs copy a mass-dependent gravity law and the same masses. This is a snapshot. Later edits stay in their own lab. The track tests horizontal forces independently.
- **Save** creates a versioned snapshot, including its layout seed. The notebook restores settings for replay. Previous trials retain their original predictions. A different transfer problem unlocks after 24 hours. The review appears in the notebook on a return visit.
- **Account** creates a local profile. Guest and account notebooks stay separate. Use the notebook to export JSON and remove records. Account settings control retention, pilot participation and permanent deletion.

## Models and assets

The [Blender gravity preview](assets/GravityLab.blend) and [exported deck](public/deck.glb) supply the V1 drop stage. React Three Fiber builds the observatory, tracks and pendulum apparatus from shared primitives at runtime. The map previews use simplified geometry. The gravity asset loads only when entering that room. Drag in a lab to orbit. Use the recenter button to restore a guided view.

The layout generator uses predefined mounts and clearance limits. The seed influences connector positions and lighting trim. Display sizes, travel distances and heights are scaled for visibility. Both models share a cart distance scale. Measurements are in SI units.

- Gravity uses an analytic fall from rest at 9.81 m/s² with optional quadratic drag, air density 1.225 kg/m³ and sphere drag coefficient 0.47. The alternative scales acceleration by a power of mass relative to 1 kg or radius relative to 10 cm.
- Motion uses horizontal sliding resistance μg, a finite constant push and a three-second coast. The coefficient represents effective friction, with the same threshold at rest. Carts cannot reverse from friction alone. Alternative laws add constant slowing, remove friction or halt instantly.
- Pendulums are undamped point masses on massless strings. The period includes the finite-angle correction. The browser uses the arithmetic-geometric mean and a sampled dimensionless trajectory. Python verifies periods using SciPy's complete elliptic integral. The alternative mass law scales the period by the mass ratio raised to −k/2.
- Browser calculations are checked by Python for both worlds when submitting a prediction. WebGL is for display. Models exclude contacts between objects, wind and rigid-body collisions.

## Data and AI

Without a key the server uses local rules and reviewed prompts. For optional AI belief classification and lunar reflection, copy .env.example to .env.local, fill OPENAI_API_KEY and a compatible OPENAI_MODEL and restart. Those text inputs go to the configured provider. Keep credentials out of version control.

Guest records use browser storage. On first use, supported V1 history is converted to V2 records. The old server trial database is separate and has no account ownership data. The V2 user interface does not use the legacy /predictions endpoint.

Account data is in observatory.sqlite, configurable with WV_DB. Passwords use Argon2. The local service issues a seven-day HTTP-only session cookie. Records expire on the next database access after the selected 7, 30, 90 or 365 days. Account deletion removes the profile, sessions and records. Exports remain on the user's device. Research participation is optional and off by default.

This is a local development setup. Keep it on loopback. A public deployment would need HTTPS, secure cookies, abuse controls, recovery procedures and a data protection review before student use.

## Verification

- npm.cmd test runs the Python and TypeScript suites.
- npm.cmd run test:browser uses Chrome and both running services. It creates a disposable account, checks save and reload, then deletes the test account. Screenshots are in tests.
- npm.cmd run build builds the frontend.
- npm.cmd run pilot runs deterministic simulated learners. See [PILOT.md](PILOT.md) for the limits of those results.
