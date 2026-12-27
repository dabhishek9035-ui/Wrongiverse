# Wrongiverse V3 research notes

The local preview explores a teaching question. If two explanations lead to the same prediction, which experiment can separate them? All learner results below come from software simulations. There are no classroom results or independently reviewed new laws in this release.

## The right answer for the wrong reason

Start two satellites on orbits with equal semi-major axes and different payloads. Predicting the same period is correct. “All satellites take the same time at any distance” and Kepler’s law agree here. Moving one satellite to a larger orbit separates the two explanations.

1. The interpreter matches a belief to one of the supported laws or asks for clarification. The server builds the experiment and validates explicit measurements against the lab limits. Preview the conditions before accepting.
2. FastAPI recomputes the comparison from both laws and rejects inconsistent browser measurements. The multiple-choice prediction updates the weights of four candidate models and an uncertain model. An unsure choice leaves those weights unchanged.
3. On **Explain**, the coach classifies the learner’s reason. The initial coaching request excludes the original belief, the selected law and its fictional measurements. Explicit follow-up questions can include the name of the fictional rule. Model interpretations can still be wrong. The report keeps the original prediction, evidence and written reason available for comparison.
4. The server checks whether that explanation would give the same answer as the reference. It ranks unseen tests where they disagree by expected information gain. **Test this reasoning** opens the proposed law and conditions. Returning to the original trial restores its original law. The pilot interface keeps the assigned experiment order.

See [the coach’s response in the live browser test](docs/coach-v3.png), [the agents](api/agents.py), [the deterministic selector](api/mechanics.py), [the browser scenario](tests/v3.mjs) and [the pilot protocol](PILOT.md). A correct answer alone cannot establish mastery.

## 3.1 · Fitting gravity predictions

The [discovery service](api/discovery.py) takes six times for a 20 m vacuum drop. It fits 0.5, 1, 2, 4 and 8 kg. The 6 kg value is held out of all fitting, search and ranking. Define x = m / (1 kg) and t₀ = √(40 / 9.81) seconds. Each candidate predicts the dimensionless ratio t / t₀.

- Compare the constant 1 with x^(−k/2), where log least squares gives k, rounded to hundredths and bounded to [0.25, 1].
- If both training errors exceed 0.05 s, fit four additional expressions of the form 1 + c f(x) with |c| ≤ 4. The terms are x − 1, √x − 1, 1/x − 1 and x² − 1.
- Check symbols and denominators with SymPy. Require finite ratios between 0.05 and 7.5 at 192 points over 0.5–10 kg. Sampling alone does not prove validity over a continuum.
- Retain candidates within 0.035 s of the best training RMSE. To pass, training RMSE must be at most 0.05 s and absolute held-out error at most 0.08 s. The user can apply only a single qualifying known law. A new or ambiguous equation has no runnable setup. These thresholds are prototype choices.

The browser uses this bounded search. To add a constrained [PySR](https://ai.damtp.cam.ac.uk/pysr/) comparison, use a separate Python environment from the project root. The first run can take several minutes to install and compile Julia packages.

```powershell
python -m venv .research
.\.research\Scripts\python.exe -m pip install -r requirements-research.txt
.\.research\Scripts\python.exe -m api.discovery --times 1.97 2.02 2.12 2.32 2.73 2.52 --pysr
```

The optional worker runs only after known families miss the training tolerance. It uses addition, subtraction and multiplication, a size limit of nine, degree at most four and seed 310. On this synthetic example PySR returned approximately t = t₀ (0.050175x + 0.9498). Training RMSE was 0.00176 s. Its held-out prediction was 2.52582 s for an input of 2.52 s. The built-in linear fit gave essentially the same prediction. Both stayed in the analysis report. This measures agreement with invented predictions, with no implication that either equation is a physical law.

## 3.2 and 3.4 · Orbital sandbox and domain boundaries

[Orbital settings and the solver](app/orbits.ts), [the Three.js scene](app/OrbitView.tsx) and [the Python reference](api/orbits.py) form the fourth lab. The domain plugs into the shared hypothesis registry, experiment selector, [question bank](app/questions.json), notebook and viewer. Extending to another subject still requires explicit registration and independent review.

- Two independent test satellites move on coplanar ellipses with opposite periapsis directions. Each semi-major axis is 9,000–26,000 km, eccentricity is 0–0.25, planet mass is 0.5–3 Earth masses and its radius is 6,371 km. The smallest permitted periapsis is 6,750 km.
- The reference period is 2π√(a³/μ) with μ = 398600.4418 km³/s² times the mass in Earth units. The browser solves E − e sin E = M at the selected time. Changing the law can alter the period while preserving orbital geometry. Conservation checks apply to the reference only.
- The scene loads when the orbit room opens. Display scale follows the largest apoapsis. Playback uses eight seconds per longest reference period at 1× speed. The renderer builds orbital paths and spacecraft from geometry and generates the planet surface from the station seed. The star field and enlarged spacecraft are visual aids. There is no atmospheric drag, mutual gravity, collision model or open-world streaming.
- [The numerical test](tests/orbit.mjs) checks 27 combinations at 361 times each. The largest measured relative error in specific energy or angular momentum was 1.78 × 10⁻¹⁵ against a 10⁻¹¹ limit. Each reference trajectory also closed within 10⁻⁷ km. These checks cover the implemented two-body model.

## 3.3 · Experiment selection with simulated learners

Run `npm.cmd run policies` to reproduce the [offline benchmark](api/policies.py). The [full results](docs/simulated-policies.json) include mean trials, scores, rewards and approximate 95% intervals. The fixed and information-gain policies each take three trials. The tabular Q-learning policy can stop after one. Its reward is mean accuracy on two unseen transfer scenarios minus 0.05 per trial.

We used seed 403, 1,800 training episodes per lab and learning assumption, then 400 new simulated learners per policy in each condition. Each learner starts with one of four laws sampled uniformly. A response has a 10% chance of switching to another answer. When the learner’s law disagrees with the reference, the learner adopts the reference with the assumed probability below. Otherwise the switch probability is 2%. The policies face matched random draws. Evaluation scenarios are separate from those used in the training reward.

| Assumed switch probability | Lab | Fixed transfer | Information gain | Learned transfer | Learned mean trials |
|---|---|---:|---:|---:|---:|
| 20% | Gravity | 71.75% | 75.25% | 65.00% | 1.00 |
| 20% | Motion | 62.00% | 67.50% | 58.38% | 2.40 |
| 20% | Pendulum | 74.50% | 80.13% | 74.00% | 2.50 |
| 20% | Orbits | 75.13% | 78.50% | 66.25% | 1.07 |
| 45% | Gravity | 83.88% | 85.88% | 83.00% | 2.41 |
| 45% | Motion | 81.25% | 87.13% | 77.50% | 1.80 |
| 45% | Pendulum | 86.38% | 91.50% | 85.50% | 2.50 |
| 45% | Orbits | 88.88% | 91.50% | 73.50% | 1.63 |

The learned policy took fewer trials and had lower mean transfer than information gain in all eight comparisons. It remains offline. The application retains the V2 selector. The intervals use the simulated learner as the sampling unit and cover sampling error within one assumed population. For example, at 20% in Orbits the information-gain interval was 76.1–80.9%, and the learned interval was 64.0–68.5%. These intervals exclude uncertainty in the assumptions, training seeds and human behavior. The simulation cannot establish a classroom benefit.

## 3.5 · Shared sessions

The desktop prototype supports a host and read-only viewers. The [session service](api/live.py) keeps at most 32 active sessions in one server process. Host and viewer tokens are separate. The browser sends a validated settings snapshot, station seed, playback time, speed, play state and comparison mode. Viewers poll and advance the local simulation between updates. Timing can drift with network delay and background tab throttling.

Ending the broadcast or going 45 seconds without host updates expires access. This preview uses local links. Public hosting, multi-server synchronization, VR, independent accessibility testing and classroom deployment remain outside this release.
