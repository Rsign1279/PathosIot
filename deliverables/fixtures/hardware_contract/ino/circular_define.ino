#define A_PIN B_PIN
#define B_PIN A_PIN
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(A_PIN, 8); }
