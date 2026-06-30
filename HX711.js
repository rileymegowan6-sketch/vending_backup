import { Gpio } from "@bratbit/onoff";

export class HX711 {
  constructor(dtPin = 17, sckPin = 27) {
    this.dt = new Gpio(dtPin, "in");
    this.sck = new Gpio(sckPin, "out");

    this.offset = 0;
    this.scale = 1;

    this.sck.writeSync(0);
  }

  isReady() {
    return this.dt.readSync() === 0;
  }

  readRaw() {
    while (!this.isReady()) {
      // small yield to avoid hard lock
    }

    let value = 0;

    for (let i = 0; i < 24; i++) {
      this.sck.writeSync(1);
      value = (value << 1) | this.dt.readSync();
      this.sck.writeSync(0);
    }

    // gain = 128 (extra pulse)
    this.sck.writeSync(1);
    this.sck.writeSync(0);

    // sign extend 24-bit
    if (value & 0x800000) value |= ~0xffffff;

    return value;
  }

  readAverage(samples = 10) {
    let sum = 0;
    for (let i = 0; i < samples; i++) {
      sum += this.readRaw();
    }
    return sum / samples;
  }

  tare(samples = 10) {
    this.offset = this.readAverage(samples);
  }

  setScale(scale) {
    this.scale = scale;
  }

  getUnits(samples = 10) {
    return (this.readAverage(samples) - this.offset) / this.scale;
  }
}