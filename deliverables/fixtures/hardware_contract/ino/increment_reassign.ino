int sdaPin = 9;
void setup() { Serial.println("XIAO_ESP32-C3"); sdaPin++; Wire.begin(sdaPin, 8); }
