"""Lab3 passive buzzer, Raspberry Pi 4 physical pin 8."""
import subprocess
import time
from threading import Lock

PIN = 8
NOTES = {"win": (523, 659, 784), "loss": (392, 294, 196), "draw": (440, 440)}
lock = Lock()
gpio = None
pwm = None


def setup():
    global gpio, pwm
    if gpio is not None:
        return
    import RPi.GPIO as GPIO
    state = subprocess.check_output(["pinctrl", "get", "14"], text=True)
    # A released line may retain its last output level. GPIO.setup below
    # requests the line from the kernel; pinctrl alone cannot show ownership.
    config, _, level = state.partition("//")[0].partition("|")
    fields = config.split()
    mode = fields[1] if fields[:1] == ["14:"] and len(fields) >= 2 else None
    if mode != "ip" and not (mode == "op" and level.strip() == "lo"):
        raise RuntimeError("Expected GPIO14 input or output-low. Check BOARD 8: " + state)
    GPIO.setmode(GPIO.BOARD)
    try:
        GPIO.setup(PIN, GPIO.OUT, initial=GPIO.LOW)
    except Exception as exc:
        raise RuntimeError(f"Cannot claim BOARD 8. Stop any other buzzer server. {exc}") from exc
    try:
        pwm = GPIO.PWM(PIN, NOTES["win"][0])
        pwm.start(0)
    except Exception:
        pwm = None
        GPIO.cleanup(PIN)
        raise
    gpio = GPIO


def play(outcome):
    with lock:
        if gpio is None:
            print("[SIM] BUZZER=" + outcome)
            return
        for frequency in NOTES[outcome]:
            try:
                pwm.ChangeFrequency(frequency)
                pwm.ChangeDutyCycle(50)
                time.sleep(0.13)
            finally:
                pwm.ChangeDutyCycle(0)
            time.sleep(0.05)


def close():
    global gpio, pwm
    with lock:
        if gpio is not None:
            try:
                pwm.stop()
            finally:
                pwm = None
                gpio.cleanup(PIN)
                gpio = None


if __name__ == "__main__":
    setup()
    try:
        for outcome in NOTES:
            print(outcome)
            play(outcome)
            time.sleep(0.6)
    finally:
        close()
