}

// Parts you can click: [name, what it does]. Keys are node names in the GLB.
const LABELS = {
  ESP32_S3: ['XIAO ESP32-C3', 'The controller. Reads every sensor and streams the data over Wi-Fi.'],
  TMP117: ['TMP117 · skin temperature', 'Blood vessels in the hands tighten under stress, so the skin cools slightly.'],
  ADS1115: ['ADS1115 · 16-bit ADC', 'Turns the GSR module\u2019s analog signal into precise numbers for the ESP32.'],
  MPU6050: ['MPU6050 · motion', 'Tells walking from sitting, so movement isn\u2019t mistaken for stress.'],
  MAX30102: ['MAX30102 · heart rate and HRV', 'Not just how fast the heart beats, but how much the gap between beats varies.'],
  BME280: ['BME280 · environment', 'Room temperature, humidity and pressure, so a hot room doesn\u2019t look like a sweaty palm.'],
  GSR_Module: ['GSR module · skin conductance', 'Sweat glands react quickly under stress, sometimes before you notice it yourself.'],
  MicroSD_Breakout: ['microSD · local storage', 'Every session is logged on the device, over its own SPI bus.'],
  Electrode_Leads: ['Finger electrodes', 'Two leads on the fingertips carry skin conductance to the GSR module.'],
  GSR_Analog: ['GSR analog line', 'The raw skin-conductance signal, on its way to the ADS1115.'],
  I2C_SDA: ['I\u00b2C data (SDA)', 'The shared data line for the I\u00b2C sensors.'],
  I2C_SCL: ['I\u00b2C clock (SCL)', 'The shared clock line for the I\u00b2C sensors.'],
  SPI_Wires: ['SPI bus', 'A dedicated bus from the ESP32 to the microSD card.'],
  Power_3V3: ['3.3 V power', 'Feeds every module from the ESP32\u2019s regulator.'],
  Ground: ['Ground', 'The common return for every module.'],
