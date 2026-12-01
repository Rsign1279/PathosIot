# PATHOS — Original Stress-Lysis Prototype

Minimal runnable version of the original PATHOS Stress-Lysis prototype.

## Components

- `app/FINALAPP.py`: Streamlit interface and serial bridge
- `data/Stress-Lysis.csv`: dataset used by the app
- `models/`: trained PyTorch model and fitted scaler
- `scripts/model.py`: neural-network definition required to load the model
- `firmware/pathos_bme280_esp32s3/`: XIAO ESP32-C3 + BME280 Arduino sketch
- Groq-powered plain-language narration of live samples every 5 to 8 seconds

## Hardware

- Serial device on macOS: Espressif native USB/JTAG, typically `/dev/cu.usbmodem*`
- Target board: **Seeed Studio XIAO ESP32-C3**
- BME280 wiring: **3V3, GND, SDA GPIO 9, SCL GPIO 8**
- Baud: **115200**
- Serial sample: `CSV:<temperature_c>,<humidity_pct>,<pressure_hpa>`

The firmware refuses to emit fake `0.00,0.00,0.00` readings when the sensor is missing. It prints an I2C scan and a clear `ERR:BME280_NOT_FOUND` message instead.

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

> Research/demo only. Stress-Lysis is synthetic, the model is a regression network over engineered environmental/activity columns, and BME280 ambient data is not physiological stress measurement.
