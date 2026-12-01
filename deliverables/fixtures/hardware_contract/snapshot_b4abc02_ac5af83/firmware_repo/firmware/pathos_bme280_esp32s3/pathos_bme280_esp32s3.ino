/*
 * PATHOS original hardware bridge — XIAO ESP32-C3 + BME280
 * Wiring: BME280 VIN -> 3V3, GND -> GND, SDA -> GPIO 9, SCL -> GPIO 8.
 * Serial: 115200 baud. Python consumes CSV:<temp_c>,<humidity>,<pressure_hpa>.
 */
#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BME280.h>

constexpr int SDA_PIN = 9;
constexpr int SCL_PIN = 8;
constexpr uint32_t BAUD = 115200;
Adafruit_BME280 bme;
bool bmeReady = false;
uint8_t bmeAddress = 0;

void scanI2C() {
  Serial.println("I2C_SCAN_BEGIN");
  uint8_t count = 0;
  for (uint8_t address = 1; address < 127; ++address) {
    Wire.beginTransmission(address);
    if (Wire.endTransmission() == 0) {
      Serial.printf("I2C_DEVICE:0x%02X\n", address);
      ++count;
    }
  }
  Serial.printf("I2C_SCAN_END:%u\n", count);
}

void setup() {
  Serial.begin(BAUD);
  delay(1500);
  Serial.println("HELLO:PATHOS_ORIGINAL,XIAO_ESP32-C3,BME280");
  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(100000);
  delay(100);
  scanI2C();

  if (bme.begin(0x76, &Wire)) {
    bmeReady = true;
    bmeAddress = 0x76;
  } else if (bme.begin(0x77, &Wire)) {
    bmeReady = true;
    bmeAddress = 0x77;
  }

  if (!bmeReady) {
    Serial.println("ERR:BME280_NOT_FOUND_CHECK_3V3_GND_SDA_GPIO9_SCL_GPIO8");
    return;
  }

  bme.setSampling(
    Adafruit_BME280::MODE_NORMAL,
    Adafruit_BME280::SAMPLING_X2,
    Adafruit_BME280::SAMPLING_X16,
    Adafruit_BME280::SAMPLING_X1,
    Adafruit_BME280::FILTER_X16,
    Adafruit_BME280::STANDBY_MS_500
  );
  Serial.printf("READY:BME280,0x%02X\n", bmeAddress);
}

void loop() {
  if (!bmeReady) {
    static uint32_t lastError = 0;
    if (millis() - lastError >= 3000) {
      lastError = millis();
      Serial.println("ERR:BME280_NOT_FOUND");
    }
    delay(20);
    return;
  }

  const float tempC = bme.readTemperature();
  const float humidity = bme.readHumidity();
  const float pressure = bme.readPressure() / 100.0F;
  if (isnan(tempC) || isnan(humidity) || isnan(pressure) ||
      tempC < -40 || tempC > 85 || humidity < 0 || humidity > 100 ||
      pressure < 300 || pressure > 1100) {
    Serial.println("ERR:BME280_BAD_SAMPLE");
  } else {
    Serial.printf("CSV:%.2f,%.2f,%.2f\n", tempC, humidity, pressure);
  }
  delay(1000);
}
