/*import { spawn } from "child_process";

const gpio = spawn("gpiomon", [
  "-c", "gpiochip0",
  "-b", "pull-up",
  "-e", "both",
  "23",
]);

gpio.stdout.on("data", (data) => {
  console.log(data.toString());
});

gpio.stderr.on("data", (data) => {
  console.error(data.toString());
});

gpio.on("close", (code) => {
  console.log("gpiomon exited:", code);
});

process.on("SIGINT", () => gpio.kill());

*/

import { HX711 } from "./HX711.js";

const SCALE_FACTOR = 26.958875739644903;

const scale = new HX711(17, 27);

console.log("Remove all weight...");
scale.tare(50);

scale.setScale(SCALE_FACTOR);

console.log("Reading every 2 seconds...\n");

setInterval(() => {
    const weight = scale.getUnits(20);

    console.log(`${weight.toFixed(1)} g`);
}, 200);