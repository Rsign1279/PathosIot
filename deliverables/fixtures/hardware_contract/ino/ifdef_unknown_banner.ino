void setup() {
#ifdef ARDUINO_XIAO_ESP32S3
  Serial.println("XIAO_ESP32-S3");
#endif
  Serial.println("XIAO_ESP32-C3");
  Wire.begin(9, 8);
}
