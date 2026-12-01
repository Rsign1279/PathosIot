constexpr int SDA_PIN = 9;
constexpr int SCL_PIN = 8;
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(SCL_PIN, SDA_PIN); }
