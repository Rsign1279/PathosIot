void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(9, 8); Wire1.begin(5, 6); bme.begin(0x76, &Wire1); }
