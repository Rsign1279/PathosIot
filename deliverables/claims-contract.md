# Pathos IoT public-claims contract (backlog B03)

`claims-contract.json` lists what the public site may say in the present tense, grounded in the shipped V1 code, and the claim patterns it must not use. `check-claims.mjs` enforces it. It has no dependencies.

```bash
node deliverables/check-claims.mjs            # exit 0 pass, 1 failing claims, 2 missing/invalid input
node deliverables/check-claims.mjs --json     # machine-readable findings
node --test deliverables/check-claims.test.mjs
```

## What the site may say (V1, present tense)

- The model is a small **PyTorch** neural network, 3 → 64 → 64 → 1 (`scripts/model.py`). Its three inputs are humidity, temperature and a step estimate, scaled with a scikit-learn scaler.
- It runs in a **Streamlit app on a laptop**. The ESP32 sends readings **over USB serial**.
- An **optional Groq narrator** sends the latest readings to Groq's cloud API, so that feature needs the internet.
- **MVP 1 sensors only:** XIAO ESP32-C3 + BME280 (temperature, humidity, pressure). Skin conductance/EDA/GSR, pulse/heart rate/HRV, skin temperature and motion are **MVP 2** and must be qualified as planned or in development.
- The demo model is trained on **Stress-Lysis, a synthetic dataset**. Its label is a demonstration, not a reading of a person. Pathos IoT is **not a medical device**; that phrase must stay in `index.html`.

## What fails the gate

| Rule | Catches |
|---|---|
| MODEL-ENSEMBLE | "voting ensemble", random forest, SVM, gradient boosting, ensemble classifier |
| MODEL-SKLEARN | scikit-learn / sklearn as the model (allowed only as "scikit-learn scaler / scaling / preprocessing") |
| LOCALITY-OFFLINE | "runs on the device", on-device inference, "needs no internet", works/100% offline, "stays local", "data never leaves" |
| MVP2-SENSORS-AS-CURRENT | MVP 2 sensors in meta/og/twitter descriptions, JSON-LD or `<title>` without an MVP 2/planned qualifier; elsewhere a sensing verb ("reads", "senses", "measures", "tracks", ...) followed by an MVP 2 sensor, unless qualified |
| ACCURACY-UNBACKED | any accuracy/F1/AUC figure, and the WESAD figure in any spelling (93.7%, 93.72 %, 0.937, 0.9372), unless the number appears in a file listed in `metrics.files` (empty today) |
| MEDICAL-CLAIM | medical-grade, clinically validated, FDA approved/cleared, "diagnoses stress" |
| MODEL-TRAINED-ON-WESAD | "trained/validated on WESAD" (V1 trains on synthetic Stress-Lysis) |
| REQUIRED-PHRASE | `index.html` loses "not a medical device" |

Warnings, which never fail the gate: "aligned to / moved to WESAD"; "windowed features" / "levels, slopes and variability".

## How matching works

- **Scanned files:** `index.html`, `deliverables/original-page.html` (the build baseline, which is also served publicly), `hardware.html`, `404.html`, `privacy.html` and the brand SVGs.
- **What counts as text:** visible text, sr-only and aria-hidden text, `alt`, `title`, `aria-label`/`-description`/`-valuetext`, `placeholder`, `data-*title|label|caption|rail`, meta descriptions, `<title>`, and every string in JSON-LD. Comments, CSS and non-JSON-LD scripts are skipped.
- **Normalisation:** inline tags (`span`, `strong`, `em`, `a`, `b`, `code`, `br`, ...) are removed before matching, so a claim split across them still matches. Entities, `&nbsp;`, soft hyphens, zero-width characters, Unicode dashes and full-width letters are normalised. Matching ignores case and tolerates extra whitespace.
- **Future-scoped sections** (`#pathos-iot`, `#roadmap`) are exempt from the locality and MVP 2 rules only. The model, accuracy and medical rules apply everywhere.
- **Self-check:** each `allowedStatements` entry is run through the rules on every invocation. If the contract forbids its own allowed wording, the check exits 2.

## Limits

- Burned-in video text (`assets/film/film-1080.mp4`) and text drawn inside images cannot be read. See REWRITE.md note 3.
- Text built at runtime by JS (`prototype.js`, `experience.js`, `play.js`, `story.js`) is not scanned. Today it labels MVP 2 parts as "planned", or describes the MVP 2 board in the hardware tour.
- A qualifier word ("MVP 2", "planned", "will", ...) anywhere in the same text unit clears the MVP 2 rule for that unit. That is deliberate, so the hero line plus its research-status span passes, but it means a qualifier can mask a claim in a long paragraph.

Keep the contract in sync when the architecture changes (Scout). When a real evaluation exists, add its metrics file to `metrics.files`.
