# B03 rewrite checklist: public copy vs the claims contract

Status: **the 18 Required rows are applied** (Rahul approved on Dec 1, 2026, 7:47 AM CT): edited directly in `deliverables/original-page.html`, `index.html` regenerated with `build-integrated.cjs` (its hero `replace` calls, formerly lines 103–104, removed per note 2). The Advisory rows are not applied. The line numbers below describe the tree *before* the edits.

Generated against branch `b03-claims-contract` on top of B02 (`1fac32b`). Line numbers are for that tree. `node deliverables/check-claims.mjs` reports **23 failing claims** today (11 in `index.html`, 12 in `deliverables/original-page.html`); applying every row in "Required" makes it pass (0 failing). The wording follows `claims-contract.json` → `allowedStatements` and quotes no accuracy figure.

## Required (fixes the 23 failing claims)

| # | File:line | Rule | Old | New | Why |
|---|---|---|---|---|---|
| 1 | `index.html:6` | MVP2-SENSORS-AS-CURRENT | `Pathos IoT is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.` | `Pathos IoT is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.` | meta description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email. |
| 2 | `index.html:14` | MVP2-SENSORS-AS-CURRENT | `Pathos IoT is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.` | `Pathos IoT is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.` | meta og:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email. |
| 3 | `index.html:21` | MVP2-SENSORS-AS-CURRENT | `Pathos IoT is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.` | `Pathos IoT is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.` | meta twitter:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email. |
| 4 | `index.html:23` | LOCALITY-OFFLINE | `It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.` | `The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq’s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.` | FAQ JSON-LD: V1 is Streamlit on a laptop over USB serial; the optional Groq narrator sends readings over the internet. |
| 5 | `index.html:127` | MVP2-SENSORS-AS-CURRENT + ACCURACY-UNBACKED | `Pathos IoT senses skin conductance and temperature, streams the signals to the model and shows the result live. It cites 93.72% accuracy on the WESAD dataset with each person held out in turn, not yet measured on Pathos IoT hardware, and the SkillsUSA top 10 finish, then invites you to collaborate.` | `Version one streams room readings from an ESP32 and BME280 to a model on a laptop and shows the result live; body sensors are planned for MVP 2. It notes the SkillsUSA top 10 finish, then invites you to collaborate.` | Film sr-only text: MVP 2 sensors as current, and a WESAD accuracy figure with no metrics file. Only valid once the film itself is re-rendered (note 3). |
| 6 | `index.html:251` | LOCALITY-OFFLINE | `<h3 class="title-2">Runs on the device</h3><p class="body-6">The model needs no internet.</p>` | `<h3 class="title-2">Runs on a laptop</h3><p class="body-6">The model runs in the local app; only the optional narrator goes online.</p>` | Feature card: the model runs in a Streamlit app on a laptop, not on the device; the optional narrator needs the internet. |
| 7 | `index.html:307` | MODEL-ENSEMBLE + MODEL-SKLEARN | `<p class="body-6">A voting ensemble, run locally.</p><span class="spec-tag">scikit-learn</span>` | `<p class="body-6">A small PyTorch network (3&rarr;64&rarr;64&rarr;1), run locally.</p><span class="spec-tag">PyTorch</span>` | Model card: scripts/model.py is a PyTorch 3->64->64->1 regressor; scikit-learn only fits the input scaler. |
| 8 | `index.html:669` | LOCALITY-OFFLINE | `It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.` | `The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq&rsquo;s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.` | Visible FAQ answer: same correction as the JSON-LD. |
| 9 | `deliverables/original-page.html:6` | MVP2-SENSORS-AS-CURRENT | `PATHOS is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.` | `PATHOS is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.` | meta description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email. |
| 10 | `deliverables/original-page.html:14` | MVP2-SENSORS-AS-CURRENT | `PATHOS is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.` | `PATHOS is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.` | meta og:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email. |
| 11 | `deliverables/original-page.html:21` | MVP2-SENSORS-AS-CURRENT | `PATHOS is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.` | `PATHOS is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.` | meta twitter:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email. |
| 12 | `deliverables/original-page.html:23` | LOCALITY-OFFLINE | `It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.` | `The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq’s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.` | FAQ JSON-LD: V1 is Streamlit on a laptop over USB serial; the optional Groq narrator sends readings over the internet. |
| 13 | `deliverables/original-page.html:99` | MVP2-SENSORS-AS-CURRENT | `PATHOS reads skin conductance, heart rhythm, skin temperature and motion,` | `PATHOS explores skin conductance, heart rhythm, skin temperature and motion,` | Hero dek in the baseline: MVP 2 sensors stated as current. New wording matches the shipped index.html hero (line 90); see note 2 about build-integrated.cjs lines 103-104. |
| 14 | `deliverables/original-page.html:100` | MVP2-SENSORS-AS-CURRENT | `with under $25 of parts.` | `with under $25 of parts. <span class="hero-research-status">Research prototype · Body sensors in development for MVP 2.</span>` | Carries the MVP 2 qualifier that index.html already shows (line 91). |
| 15 | `deliverables/original-page.html:136` | MVP2-SENSORS-AS-CURRENT + ACCURACY-UNBACKED | `PATHOS senses skin conductance and temperature, streams the signals to the model and shows the result live. It cites 93.72% accuracy on the WESAD dataset with each person held out in turn, not yet measured on PATHOS hardware, and the SkillsUSA top 10 finish, then invites you to collaborate.` | `Version one streams room readings from an ESP32 and BME280 to a model on a laptop and shows the result live; body sensors are planned for MVP 2. It notes the SkillsUSA top 10 finish, then invites you to collaborate.` | Film sr-only text: MVP 2 sensors as current, and a WESAD accuracy figure with no metrics file. Only valid once the film itself is re-rendered (note 3). |
| 16 | `deliverables/original-page.html:253` | LOCALITY-OFFLINE | `<h3 class="title-2">Runs on the device</h3><p class="body-6">The model needs no internet.</p>` | `<h3 class="title-2">Runs on a laptop</h3><p class="body-6">The model runs in the local app; only the optional narrator goes online.</p>` | Feature card: the model runs in a Streamlit app on a laptop, not on the device; the optional narrator needs the internet. |
| 17 | `deliverables/original-page.html:313` | MODEL-ENSEMBLE + MODEL-SKLEARN | `<p class="body-6">A voting ensemble, run locally.</p><span class="spec-tag">scikit-learn</span>` | `<p class="body-6">A small PyTorch network (3&rarr;64&rarr;64&rarr;1), run locally.</p><span class="spec-tag">PyTorch</span>` | Model card: scripts/model.py is a PyTorch 3->64->64->1 regressor; scikit-learn only fits the input scaler. |
| 18 | `deliverables/original-page.html:650` | LOCALITY-OFFLINE | `It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.` | `The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq&rsquo;s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.` | Visible FAQ answer: same correction as the JSON-LD. |

## Advisory (optional; reported as warnings, does not fail the gate)

| File:line | Old | New | Why |
|---|---|---|---|
| `index.html:306` | `<p class="body-6">Short windows become levels, slopes and variability.</p><span class="spec-tag">Windowed features</span>` | `<p class="body-6">Humidity, temperature and a step estimate become three scaled inputs.</p><span class="spec-tag">scikit-learn scaler</span>` | Advisory (WARN-WINDOWED-FEATURES): no windowed features in V1; FINALAPP.py feeds three per-sample inputs. |
| `index.html:312` | `Aligned to <a href="https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html" target="_blank" rel="noopener noreferrer">WESAD</a>, a public lab stress dataset. Not yet validated on Pathos IoT hardware.` | `The demo model is trained on Stress-Lysis, a synthetic dataset. Next we compare against <a href="https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html" target="_blank" rel="noopener noreferrer">WESAD</a>, a public lab stress dataset. Not yet validated on Pathos IoT hardware.` | Advisory (WARN-WESAD-ALIGNMENT): V1 trains on synthetic Stress-Lysis, not WESAD. |
| `deliverables/original-page.html:312` | `<p class="body-6">Short windows become levels, slopes and variability.</p><span class="spec-tag">Windowed features</span>` | `<p class="body-6">Humidity, temperature and a step estimate become three scaled inputs.</p><span class="spec-tag">scikit-learn scaler</span>` | Advisory, baseline copy of index.html line 306. |
| `deliverables/original-page.html:318` | `Aligned to <a href="https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/" target="_blank" rel="noopener noreferrer">WESAD</a>, a public lab stress dataset. Not yet validated on PATHOS hardware.` | `The demo model is trained on Stress-Lysis, a synthetic dataset. Next we compare against <a href="https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/" target="_blank" rel="noopener noreferrer">WESAD</a>, a public lab stress dataset. Not yet validated on PATHOS hardware.` | Advisory, baseline copy of index.html line 312 (baseline keeps the old WESAD URL; B01 link-fixes.cjs rewrites it at build). |

Also advisory, not changed: `index.html:565` (roadmap) "Room sensors can’t read stress, so we moved to WESAD." sits in a future/history section and is skipped by the current-scope rules. The roadmap story is the founder's; leave it unless Rahul wants it reworded.

## Notes for whoever applies this (after Rahul says yes)

1. **`index.html` is generated.** `deliverables/build-integrated.cjs` builds it from `deliverables/original-page.html`, and `verify-integrated.cjs` compares the two section by section. Apply each change to *both* files (rows above come in pairs), or follow the B02 pattern: put the replacements in a `claims-copy-fixes.json` map applied by both build and verify, leaving the baseline byte-for-byte. Pick one:
   - Edit both files (tested: with every Required row applied, `check-claims` passes and `verify-integrated.cjs` still passes).
   - Map route: the baseline then keeps the old wording, so `check-claims` would keep failing on `deliverables/original-page.html`. That file is publicly served (HTTP 200 at `https://pathosiot.vercel.app/deliverables/original-page.html`, checked Dec 1, 2026), so dropping it from the scan would need it to stop being served, a deploy change that needs Rahul's yes.
2. **Hero (baseline rows for lines 99–100).** `build-integrated.cjs` lines 103–104 already swap "reads" for "explores" and append the `hero-research-status` span when building `index.html`. If the baseline is edited as proposed, delete those two `replace` calls in the same commit, or the span is added twice.
3. **The film itself.** `assets/film/film-1080.mp4` has the claims burned into the frames: about 12–17 s, "Sense: skin conductance, temperature, pulse, motion"; about 24–27 s, the WESAD accuracy figure ("LOSO accuracy on WESAD"). Text tests cannot see video pixels. The new sr-only wording (rows for `index.html:127` / `original-page.html:136`) describes a re-rendered film. Until the film is re-cut it no longer matches the video, so both should change together. `DESIGN.md` calls the film text the founder's own words, so this is Rahul's call.
   **Done (B03 film re-cut, follow-up commit):** frames 469–526 (Sense) and 718–819 (accuracy card) were rewritten. Sense now lists room temperature, humidity and pressure with "body sensors: MVP 2", and the chart labels read TEMPERATURE / HUMIDITY / PULSE · MVP 2 / MOTION · MVP 2. The accuracy card is now "MVP 2 · body sensors in development", with a footer saying version one is ESP32 + BME280 on a laptop demo and not a medical device. The sr-only text was updated to match, and the video URL is now `?v=3`.
4. The Groq mention in the FAQ is factual (`app/FINALAPP.py` sends the latest readings and label to Groq when `GROQ_API_KEY` is set). If Rahul prefers not to name the vendor, "an optional AI narrator sends the latest readings to a cloud API" is also allowed by the contract.

## Machine-readable block

Used by the pressure test to apply this checklist to a temporary copy. Each `old` must occur exactly once on its `line`.

```json rewrite
{
 "required": [
  {
   "file": "index.html",
   "line": 6,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "Pathos IoT is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.",
   "new": "Pathos IoT is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.",
   "why": "meta description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email."
  },
  {
   "file": "index.html",
   "line": 14,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "Pathos IoT is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.",
   "new": "Pathos IoT is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.",
   "why": "meta og:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email."
  },
  {
   "file": "index.html",
   "line": 21,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "Pathos IoT is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.",
   "new": "Pathos IoT is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.",
   "why": "meta twitter:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email."
  },
  {
   "file": "index.html",
   "line": 23,
   "rule": "LOCALITY-OFFLINE",
   "old": "It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.",
   "new": "The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq’s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.",
   "why": "FAQ JSON-LD: V1 is Streamlit on a laptop over USB serial; the optional Groq narrator sends readings over the internet."
  },
  {
   "file": "index.html",
   "line": 127,
   "rule": "MVP2-SENSORS-AS-CURRENT + ACCURACY-UNBACKED",
   "old": "Pathos IoT senses skin conductance and temperature, streams the signals to the model and shows the result live. It cites 93.72% accuracy on the WESAD dataset with each person held out in turn, not yet measured on Pathos IoT hardware, and the SkillsUSA top 10 finish, then invites you to collaborate.",
   "new": "Version one streams room readings from an ESP32 and BME280 to a model on a laptop and shows the result live; body sensors are planned for MVP 2. It notes the SkillsUSA top 10 finish, then invites you to collaborate.",
   "why": "Film sr-only text: MVP 2 sensors as current, and a WESAD accuracy figure with no metrics file. Only valid once the film itself is re-rendered (note 3)."
  },
  {
   "file": "index.html",
   "line": 251,
   "rule": "LOCALITY-OFFLINE",
   "old": "<h3 class=\"title-2\">Runs on the device</h3><p class=\"body-6\">The model needs no internet.</p>",
   "new": "<h3 class=\"title-2\">Runs on a laptop</h3><p class=\"body-6\">The model runs in the local app; only the optional narrator goes online.</p>",
   "why": "Feature card: the model runs in a Streamlit app on a laptop, not on the device; the optional narrator needs the internet."
  },
  {
   "file": "index.html",
   "line": 307,
   "rule": "MODEL-ENSEMBLE + MODEL-SKLEARN",
   "old": "<p class=\"body-6\">A voting ensemble, run locally.</p><span class=\"spec-tag\">scikit-learn</span>",
   "new": "<p class=\"body-6\">A small PyTorch network (3&rarr;64&rarr;64&rarr;1), run locally.</p><span class=\"spec-tag\">PyTorch</span>",
   "why": "Model card: scripts/model.py is a PyTorch 3->64->64->1 regressor; scikit-learn only fits the input scaler."
  },
  {
   "file": "index.html",
   "line": 669,
   "rule": "LOCALITY-OFFLINE",
   "old": "It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.",
   "new": "The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq&rsquo;s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.",
   "why": "Visible FAQ answer: same correction as the JSON-LD."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 6,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "PATHOS is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.",
   "new": "PATHOS is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.",
   "why": "meta description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 14,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "PATHOS is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.",
   "new": "PATHOS is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.",
   "why": "meta og:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 21,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "PATHOS is a research prototype that reads skin conductance, pulse, skin temperature and motion to explore stress patterns. Not a medical device.",
   "new": "PATHOS is a stress-awareness research prototype. Version one streams ESP32 and BME280 room readings to a laptop demo over USB; body sensors are planned for MVP 2. Not a medical device.",
   "why": "meta twitter:description: MVP 2 body sensors stated as current; MVP 1 is ESP32 + BME280. This text unfurls in LinkedIn/email."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 23,
   "rule": "LOCALITY-OFFLINE",
   "old": "It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.",
   "new": "The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq’s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.",
   "why": "FAQ JSON-LD: V1 is Streamlit on a laptop over USB serial; the optional Groq narrator sends readings over the internet."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 99,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "PATHOS reads skin conductance, heart rhythm, skin temperature and motion,",
   "new": "PATHOS explores skin conductance, heart rhythm, skin temperature and motion,",
   "why": "Hero dek in the baseline: MVP 2 sensors stated as current. New wording matches the shipped index.html hero (line 90); see note 2 about build-integrated.cjs lines 103-104."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 100,
   "rule": "MVP2-SENSORS-AS-CURRENT",
   "old": "with under $25 of parts.",
   "new": "with under $25 of parts. <span class=\"hero-research-status\">Research prototype · Body sensors in development for MVP 2.</span>",
   "why": "Carries the MVP 2 qualifier that index.html already shows (line 91)."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 136,
   "rule": "MVP2-SENSORS-AS-CURRENT + ACCURACY-UNBACKED",
   "old": "PATHOS senses skin conductance and temperature, streams the signals to the model and shows the result live. It cites 93.72% accuracy on the WESAD dataset with each person held out in turn, not yet measured on PATHOS hardware, and the SkillsUSA top 10 finish, then invites you to collaborate.",
   "new": "Version one streams room readings from an ESP32 and BME280 to a model on a laptop and shows the result live; body sensors are planned for MVP 2. It notes the SkillsUSA top 10 finish, then invites you to collaborate.",
   "why": "Film sr-only text: MVP 2 sensors as current, and a WESAD accuracy figure with no metrics file. Only valid once the film itself is re-rendered (note 3)."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 253,
   "rule": "LOCALITY-OFFLINE",
   "old": "<h3 class=\"title-2\">Runs on the device</h3><p class=\"body-6\">The model needs no internet.</p>",
   "new": "<h3 class=\"title-2\">Runs on a laptop</h3><p class=\"body-6\">The model runs in the local app; only the optional narrator goes online.</p>",
   "why": "Feature card: the model runs in a Streamlit app on a laptop, not on the device; the optional narrator needs the internet."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 313,
   "rule": "MODEL-ENSEMBLE + MODEL-SKLEARN",
   "old": "<p class=\"body-6\">A voting ensemble, run locally.</p><span class=\"spec-tag\">scikit-learn</span>",
   "new": "<p class=\"body-6\">A small PyTorch network (3&rarr;64&rarr;64&rarr;1), run locally.</p><span class=\"spec-tag\">PyTorch</span>",
   "why": "Model card: scripts/model.py is a PyTorch 3->64->64->1 regressor; scikit-learn only fits the input scaler."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 650,
   "rule": "LOCALITY-OFFLINE",
   "old": "It stays local: the model runs on the device. In MVP 2, caregivers get alerts over the network.",
   "new": "The version one demo runs on a laptop: the ESP32 sends readings over USB and the model runs in the local app. An optional narrator sends the latest readings to Groq&rsquo;s cloud API, so that feature needs the internet. In MVP 2, caregivers get alerts over the network.",
   "why": "Visible FAQ answer: same correction as the JSON-LD."
  }
 ],
 "advisory": [
  {
   "file": "index.html",
   "line": 306,
   "old": "<p class=\"body-6\">Short windows become levels, slopes and variability.</p><span class=\"spec-tag\">Windowed features</span>",
   "new": "<p class=\"body-6\">Humidity, temperature and a step estimate become three scaled inputs.</p><span class=\"spec-tag\">scikit-learn scaler</span>",
   "why": "Advisory (WARN-WINDOWED-FEATURES): no windowed features in V1; FINALAPP.py feeds three per-sample inputs."
  },
  {
   "file": "index.html",
   "line": 312,
   "old": "Aligned to <a href=\"https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html\" target=\"_blank\" rel=\"noopener noreferrer\">WESAD</a>, a public lab stress dataset. Not yet validated on Pathos IoT hardware.",
   "new": "The demo model is trained on Stress-Lysis, a synthetic dataset. Next we compare against <a href=\"https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html\" target=\"_blank\" rel=\"noopener noreferrer\">WESAD</a>, a public lab stress dataset. Not yet validated on Pathos IoT hardware.",
   "why": "Advisory (WARN-WESAD-ALIGNMENT): V1 trains on synthetic Stress-Lysis, not WESAD."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 312,
   "old": "<p class=\"body-6\">Short windows become levels, slopes and variability.</p><span class=\"spec-tag\">Windowed features</span>",
   "new": "<p class=\"body-6\">Humidity, temperature and a step estimate become three scaled inputs.</p><span class=\"spec-tag\">scikit-learn scaler</span>",
   "why": "Advisory, baseline copy of index.html line 306."
  },
  {
   "file": "deliverables/original-page.html",
   "line": 318,
   "old": "Aligned to <a href=\"https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/\" target=\"_blank\" rel=\"noopener noreferrer\">WESAD</a>, a public lab stress dataset. Not yet validated on PATHOS hardware.",
   "new": "The demo model is trained on Stress-Lysis, a synthetic dataset. Next we compare against <a href=\"https://ubicomp.eti.uni-siegen.de/home/datasets/icmi18/\" target=\"_blank\" rel=\"noopener noreferrer\">WESAD</a>, a public lab stress dataset. Not yet validated on PATHOS hardware.",
   "why": "Advisory, baseline copy of index.html line 312 (baseline keeps the old WESAD URL; B01 link-fixes.cjs rewrites it at build)."
  }
 ]
}
```
