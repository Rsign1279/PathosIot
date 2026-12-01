void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(9, 8); }
void reinit() { Wire.begin(D4, D5); }
