constexpr int BASE = 8;
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(BASE + 1, BASE); }
