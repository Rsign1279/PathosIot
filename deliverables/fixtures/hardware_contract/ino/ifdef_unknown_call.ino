void setup() {
  Serial.println("XIAO_ESP32-C3");
#ifdef ARDUINO_XIAO_ESP32S3
  Wire.begin(5, 6);
#else
  Wire.begin(9, 8);
#endif
}
