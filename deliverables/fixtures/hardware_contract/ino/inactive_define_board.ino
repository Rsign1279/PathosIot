#if 0
#define BOARD_NAME "XIAO_ESP32-S3"
#error "S3 build not supported"
#endif
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(9, 8); }
