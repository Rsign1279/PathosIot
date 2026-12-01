constexpr int SDA_PIN = 9, SCL_PIN = 8;
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(SDA_PIN, SCL_PIN); }
