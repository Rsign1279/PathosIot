#if defined(ARDUINO_XIAO_ESP32C3)
constexpr int SDA_PIN = 9;
#else
constexpr int SDA_PIN = 5;
#endif
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(SDA_PIN, 8); }
