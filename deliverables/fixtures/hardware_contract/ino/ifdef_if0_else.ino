#if 0
constexpr int SDA_PIN = 5;
void a() { Wire.begin(5, 6); }
#else
constexpr int SDA_PIN = 9;
#endif
constexpr int SCL_PIN = 8;
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(SDA_PIN, SCL_PIN); }
