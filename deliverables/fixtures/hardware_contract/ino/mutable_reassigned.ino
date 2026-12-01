int sdaPin = 9;
void setup() { Serial.println("XIAO_ESP32-C3"); if (digitalRead(2)) sdaPin = 6; Wire.begin(sdaPin, 8); }
