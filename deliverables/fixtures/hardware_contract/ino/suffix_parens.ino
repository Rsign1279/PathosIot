#define SDA_PIN (9U)
static constexpr uint8_t SCL_PIN{8u};
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin((SDA_PIN), SCL_PIN); }
