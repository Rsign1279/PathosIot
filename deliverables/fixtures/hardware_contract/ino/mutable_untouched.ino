int sdaPin = 9;
int sclPin{8};
void setup() { Serial.println("XIAO_ESP32-C3"); if (sdaPin == 9) {} Wire.begin(sdaPin, sclPin); }
