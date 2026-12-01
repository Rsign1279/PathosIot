/* Old S3 wiring: SDA -> GPIO 5, SCL -> GPIO 6. Wire.begin(5, 6); */
// Wire.begin(D4, D5);   <- the XIAO default, NOT used here
constexpr int SDA_PIN = 9;  // was 5
constexpr int SCL_PIN = 8;  // was 6
void setup() {
  Serial.println("HELLO:XIAO_ESP32-C3");
  Serial.println("tip: Wire.begin(5,6) is what the S3 example uses");  // string, not a call
  Wire.beginTransmission(0x76);
  Wire.begin(SDA_PIN, SCL_PIN);
}
