# Observatory evaluation protocol

## What has been tested

Run `npm.cmd run pilot` to simulate four noise-free learner models in each lab. Each always chooses the outcome that follows from its own law. Both policies start with the same first experiment and five equal weights, including the uncertain model. The simulation stops at 80% maximum posterior weight, when it runs out of distinct candidates or after five trials. A wrong or unresolved case is one in which the simulated law finishes below 80%.

| Lab | Fixed mean trials | Adaptive mean trials | Fixed mean final entropy | Adaptive mean final entropy |
|---|---:|---:|---:|---:|
| Gravity | 3.00 | 2.75 | 0.588 bits | 0.582 bits |
| Motion | 2.00 | 2.00 | 0.826 bits | 0.826 bits |
| Pendulum | 2.75 | 2.75 | 0.472 bits | 0.472 bits |
| Orbits | 2.25 | 2.25 | 0.649 bits | 0.601 bits |

Across these 16 simulated learners, no pair of named models had identical answer patterns across the entire diagnostic bank. Both policies reached the threshold for the correct model in all 16 cases. Adaptive selection saved one trial across the four gravity learners. It tied the fixed sequence on trial count in the other labs.

This simulation tests identification of a fixed belief. The [separate V3 experiment](RESEARCH.md) tests transfer under explicitly assumed rates of learning and guessing.

These checks validate the experiment bank under idealized responses. No human learning, retention or educational benefit can be inferred from them. The simulator uses the same models as the selector. A student can guess, revise an explanation mid-session or follow a model outside this set.

## Question bank review

The [question bank](app/questions.json) includes one immediate question and one delayed question per room. The answer keys were checked against the following reasoning during implementation.

| Lab | Immediate check | Delayed check | Remaining ambiguity |
|---|---|---|---|
| Gravity | Equal fall time at equal height in lunar vacuum | Same drag force means smaller deceleration for the heavier capsule | In one air trial either mass or drag can explain which lands first |
| Motion | Velocity remains unchanged after thrust stops at zero net force | Two velocity components persist after the sideways impulse | Friction and spontaneous slowing can both bring a cart to rest |
| Pendulum | Mass cancels from the equation of motion | Quadrupling length doubles period at equal angle and gravity | Identical lengths cannot distinguish length dependence from a fixed period |
| Orbits | Quadrupling orbital radius multiplies period by eight | Doubling central mass divides the period by √2 | Equal orbital sizes cannot distinguish a constant period from Kepler's law |

The prompts repeat across trials in the same room. A first exposure per learner per room should be used for an independent evaluation. Keep a larger holdout bank before evaluating repeated practice. Independent educator review and real student calibration remain pending.

## Local opt-in pilot

1. Only use an authorized local pilot with informed participation. Accounts start with participation disabled. A participant can opt in under **Account**. The server randomly chooses a fixed or adaptive order and keeps it until withdrawal.
2. Start the same controlled trial for everyone in a lab. Use **Test my belief** and the recommended next trial. The fixed group follows the preset bank order. Adaptive selection ranks candidate experiments by expected information gain. Already seen and uninformative comparisons are excluded.
3. Record immediate responses and return at least 24 hours later for the notebook review. The participant can withdraw, export or delete data. Withdrawal excludes previous records from future queries. Deletion and retention limits also affect eligible denominators.
4. Run `python -m api.pilot --consented` locally. The report groups records by assigned sequence and lab. It shows trial count, unsure answers, mean posterior entropy, completion among eligible trials, accuracy among completed responses and wrong choices for both phases. It counts only the first answer per trial and phase. Null values indicate no eligible observations. It does not include names or free text.
5. Inspect missing follow-ups, skewed assignments, repeated learners, differences in starting setup and changes in reasoning before comparing outcomes. Coaching can influence responses. Keep coaching access consistent across groups. The interface suppresses the coach’s alternate experiment button on pilot entries. This is a descriptive trial-level report.

## Calibrate the response likelihood

The default 0.90 probability of an answer consistent with a named model is provisional. The remaining probability is split between the other two choices. The uncertain model is uniform. The app never infers a ground-truth label from a correct answer.

With separately authorized, independently labeled examples, prepare a local CSV with columns `consent,room,label,choice,settings`. Use yes for consent, the room key, a reviewed law ID from api/mechanics.py, the zero-based choice and a quoted JSON configuration. Exclude identifying text. Keep this file outside the repository.

Run `python -m api.pilot --labels PATH`. The report estimates per-room smoothed agreement as (matching answers + 1) / (labeled examples + 3). Validate candidates on different learners before changing the production likelihood. The command does not train on user data or change app settings.
