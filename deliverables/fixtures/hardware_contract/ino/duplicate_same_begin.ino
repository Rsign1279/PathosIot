constexpr int SDA_PIN = 9;
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(SDA_PIN, 8); }
void reinit() { Wire.end(); Wire.begin(D9, D8); }
