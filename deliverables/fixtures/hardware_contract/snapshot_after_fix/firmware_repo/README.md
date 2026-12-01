# PATHOS — Original Stress-Lysis Prototype

Minimal runnable version of the original PATHOS Stress-Lysis prototype.

## Components

- `app/FINALAPP.py`: Streamlit interface and serial bridge
- `data/Stress-Lysis.csv`: dataset used by the app
- `models/`: trained PyTorch model and fitted scaler
- `scripts/model.py`: neural-network definition required to load the model
- `firmware/pathos_bme280_esp32s3/`: XIAO ESP32-C3 + BME280 Arduino sketch (the folder name is historical; the board is the C3)
- Groq-powered plain-language narration of live samples every 5 to 8 seconds

## Hardware

- Serial device on macOS: Espressif native USB/JTAG, typically `/dev/cu.usbmodem*`
- Target board: **Seeed Studio XIAO ESP32-C3**
- BME280 wiring: **3V3, GND, SDA GPIO 9, SCL GPIO 8**
- These pins come from the sketch (`Wire.begin(SDA_PIN, SCL_PIN)` with 9 and 8), not the XIAO's default I2C pins (D4/D5, which are GPIO 6/7 on the C3). On the XIAO ESP32-C3, GPIO 9 is pin D9 and GPIO 8 is pin D8. Both are ESP32-C3 strapping pins and GPIO 9 is also the BOOT button, so pressing BOOT pulls the I2C data line low; the BME280 breakout's pull-ups keep both high at reset ([Seeed pin map](https://wiki.seeedstudio.com/XIAO_ESP32C3_Getting_Started/)).
- Baud: **115200**
- Serial sample: `CSV:<temperature_c>,<humidity_pct>,<pressure_hpa>`

The firmware refuses to emit fake `0.00,0.00,0.00` readings when the sensor is missing. It prints an I2C scan and a clear `ERR:BME280_NOT_FOUND` message instead.

## Hardware contract (B02)

`tools/hardware_contract.py` (standard library only) reads the board name from the sketch's runtime banner and the effective `Wire.begin` SDA/SCL pins (comments and inactive `#if` branches ignored, constants and D-aliases resolved), then fails if this README, the app, or the PathosIot site copy disagree. The pins are firmware-derived, not confirmed against the physical wiring. Ambiguous or missing input fails loudly.

```bash
python3 tests/test_hardware_contract.py -v
PATHOS_SITE_REPO=../PathosIot python3 tools/hardware_contract.py
```

Without a PathosIot checkout the site checks are skipped with a notice; CI sets `PATHOS_CONTRACT_REQUIRE_ALL=1`, which turns any skip into a failure.

## Run

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
./run_pathos.command
```

Or:

```bash
.venv/bin/streamlit run app/FINALAPP.py --server.port 8501
```

Open <http://localhost:8501>. The model artifacts are pre-trained in `models/`.

## Groq narrator

Copy `.env.example` to `.env`, then paste your private Groq key after `GROQ_API_KEY=`. The app reloads this ignored local file while it runs, so the narrator can start without placing the key in source control.

The narrator uses Groq's production `openai/gpt-oss-20b` model. It activates only when the ESP32 is connected and valid BME280 samples are fresh. The one-second sensor display remains independent of the narrator's randomized 5 to 8 second cadence.

## Input guard (B06)

`scripts/pathos_guard.py` holds `predict`, `parse_sensor_line` and `estimate_steps`. `predict` refuses to classify (the model is not run and no label is shown) when any input is missing, not a finite number, or outside the Stress-Lysis CSV ranges (Humidity 10 to 30, Temperature 79 to 99 °F, Step_count 0 to 200 integers), when temperature is not humidity + 69 (true of every training row), or when the step count comes from the legacy proxy. The live BME280 panel always uses the proxy, so it shows a "PROXY STEPS" / "OUT OF TRAINING RANGE" banner instead of a label.

Tests (no hardware, no network):

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest
```

> Research/demo only. Demo on synthetic data, not a medical device. Stress-Lysis is synthetic, the model is a regression network over engineered environmental/activity columns, and BME280 ambient data is not physiological stress measurement.
