#define USE_C3_WIRING
#ifdef USE_C3_WIRING
  #define I2C_SDA 9
  #define I2C_SCL 8
#elif defined(USE_S3_WIRING)
  #define I2C_SDA 5
  #define I2C_SCL 6
#else
  #error no wiring
#endif
#ifndef USE_C3_WIRING
void x() { Wire.begin(1, 2); }
#endif
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(I2C_SDA, I2C_SCL); }
