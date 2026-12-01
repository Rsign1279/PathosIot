#define BOARD_SDA 9
#define I2C_SDA BOARD_SDA
#define I2C_SCL 0x08
void setup() { Serial.println("XIAO_ESP32-C3"); Wire.begin(I2C_SDA, I2C_SCL, 100000); }
