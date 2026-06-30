// Payment Logic
import { HX711 } from "./HX711.js";
const backend_url = 'https://czfxjgsspdoyteliupfb.supabase.co/functions/v1/authorize-payment';


async function capture_payment(payment_intent_id, amount) {
    const response = await fetch(backend_url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            action: "capture",
            payment_intent_id,
            amount,
        }),
    });

    return await response.json();
}

async function terminal_request() {

    try {

        const create_intent = await fetch(backend_url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                action: "create_auth",
            }),

        });

        const user_intent = await create_intent.json()
        console.log(user_intent)

        const process_auth = await fetch(backend_url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                action: "process_auth",
                payment_intent_id: user_intent.payment_intent_id,
            })

        });

        const user_process_auth = await process_auth.json()
        console.log(user_process_auth.status)

        const response = await fetch(backend_url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                action: "response",
                payment_intent_id: user_intent.payment_intent_id
            })
        });

        return new Promise((resolve, reject) => {
            const interval = setInterval(async () => {
                try {
                    
                    const response = await fetch(backend_url, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            action: "response",
                            payment_intent_id: user_intent.payment_intent_id
                        })
                    });

                    const user_response = await response.json();
                    console.log("Current Card Status:", user_response.status);

                    
                    if (user_response.status === "requires_capture") {
                        clearInterval(interval);
                        console.log("Transaction Authorized! Safe to open door.");
                        
                        hardware_logic(user_intent)

                        // RUN RASPBERRY PI HARDWARE HERE

                        
                        resolve(user_response);
                    }

                    
                    if (user_response.status === "canceled") {
                        clearInterval(interval);
                        reject(new Error("Payment was canceled."));
                    }

                } catch(err) {
                    clearInterval(interval);
                    reject(err);
                }
            }, 2000); 
        });

    } catch(err) {

        console.error("CRITICAL: Terminal setup failed entirely.", err);
        throw err;

    }

    return {
        payment_intent_id,
        user_intent,
    };

};

//MAKE SURE TO UNCOMMENT THIS

//const card_info = await terminal_request();
//console.log("CARD READY FOR USER", card_info)

hardware_logic()

function waitForWeight(scale, threshold = 5) {
    return new Promise((resolve) => {
        const interval = setInterval(() => {
            const weight = scale.getUnits(20);

            console.log(`${weight.toFixed(1)} g`);

            if (weight > threshold) {
                clearInterval(interval);
                resolve(weight);
            }
        }, 200);
    });
}

// Reed Switch Function

import { spawn } from "child_process";

function waitForDoorCycle() {
    return new Promise((resolve, reject) => {
        const gpio = spawn("gpiomon", [
            "-c", "gpiochip0",
            "-b", "pull-up",
            "-e", "both",
            "23",
        ]);

        let doorOpened = false;
        let lastEvent = 0;
        const DEBOUNCE_MS = 500;

        gpio.stdout.on("data", (data) => {
            const now = Date.now();

            if (now - lastEvent < DEBOUNCE_MS) return;
            lastEvent = now;

            const line = data.toString().trim();
            console.log("GPIO:", line);

            if (!doorOpened && line.includes("rising")) {
                console.log("Door opened.");
                doorOpened = true;
                return;
            }

            if (doorOpened && line.includes("falling")) {
                console.log("Door closed.");
                gpio.kill();
                resolve();
                console.log("Door Has Been Opened + Closed")
            }
        });

        gpio.stderr.on("data", (data) => {
            reject(new Error(data.toString()));
        });

        gpio.on("error", reject);
    });
}

// Load Cell Functions 

const SCALE_FACTOR = 26.958875739644903;
const scale = new HX711(17, 27);
scale.setScale(SCALE_FACTOR);

async function tare_load() {
    scale.tare(1);
};

async function save_load() {
    return scale.getUnits(20)
};

async function hardware_logic(card_info) {

    // capture_payment(card_info.payment_intent_id, 50)
    
    await tare_load()

    await waitForDoorCycle()

    await save_load()
    
    /*const SCALE_FACTOR = 26.958875739644903;

    const scale = new HX711(17, 27);

    console.log("Remove all weight...");
    scale.tare(1);
    scale.setScale(SCALE_FACTOR);

    console.log("Waiting for weight...");

    const weight = await waitForWeight(scale);

    console.log(`Captured weight: ${weight.toFixed(1)} g`);*/
};

/* 

ORDER FLOW:

Tap/Insert/Swipe (Create Payment Intent) --> Wait until door is open via sensor --> Check the current weight of the load cells (Top and Bottom Shelf, Set them temporarily) --> While loop: if door senor is open then: if load cell weight has changed in the 100g-300g range then: add item to list; else if door sensor closed --> Post list to backend (Charge endpoint) --> Backend Confirms List, adds prices, Charges Card

*/

/*

const state = {

    door_state: false,
    session_state: false

};

let cart = {}

// Lock Functions

const lock = new Gpio(18, 'out');

let sessionTimeout;

function unlock_door() {

    lock.writeSync(1);

    sessionTimeout = setTimeout(() => {

        if (!state.door_state) {

            // End Session Function

            lock.writeSync(0);

        }

    }, 30000)

};

const doorSensor = new Gpio(17, "in", "both");

let debouncing = false

doorSensor.watch((err, value) => {

    if (err || debouncing) return;

    debouncing = true
    setTimeout(() => {
        debouncing = false
    }, 200)

    state.door_state = value === 1

    if (state.door_state) {

        clearTimeout(sessionTimeout)

        console.log("Door Opened")

        setTimeout(() => {

            lock.writeSync(0)

        }, 3000);

    }

});

// Check Initial and Final Weight

const HX711 = require("hx711");

const topShelfScale = new HX711({
    dout: 5,
    pd_sck: 6
});

const bottomShelfScale = new HX711({
    dout: 13,
    pd_sck: 19
});

async function track_weight() {

    const topShelfWeight = await topShelfScale.getWeight();
    const bottomShelfWeight = await bottomShelfScale.getWeight();

    return {
        top: topShelfWeight,
        bottom: bottomShelfWeight
    };

};

// Wait until door is closed

async function door_0() {

    return new Promise((resolve) => {

        const watcher = (err, value) => {

            if (err) return

            if (value === 0) {

                doorSensor.unwatch(watcher)

                resolve();

                // Function

            }

        };

        doorSensor.watch(watcher)

    })

};

// List of Items Taken

const product_weight = {

    top: {weight: 500},
    bottom: {weight: 500}

};

async function get_list(initial_weight, final_weight) {

    const top_delta = initial_weight.top - final_weight.top;
    const bottom_delta = initial_weight.bottom - final_weight.bottom

    const top_taken = Math.max(0, Math.round(top_delta / product_weight.top.weight))
    const bottom_taken = Math.max(0, Math.round(bottom_delta / product_weight.bottom.weight))

    return {top_taken, bottom_taken}

};



// Full Process

async function current_session() {

        unlock_door()
        const starting_weight = await track_weight()
        await door_0()
        await new Promise(resolve => setTimeout(resolve, 2000))
        const ending_weight = await track_weight()
        const cart = await get_list(starting_weight, ending_weight)
        // POST LIST TO BACKEND AND CHARGE
        state.lock_state = false
        state.session_state = false

}

*/