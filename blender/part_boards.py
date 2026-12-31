"""What is on every circuit board, in one place.

Units are breadboard holes (2.54 mm). x runs right, y runs to the back of the part.
part_art.py draws the board picture from this (tracks, pads, printed names) and
remodel_parts.py stands the real 3D components on the same spots, so the two always match.

A component is (kind, x, y, turn in degrees, options).
"""

INK = {
    "blue": (16, 62, 138), "navy": (14, 44, 104), "green": (18, 98, 56), "teal": (0, 116, 128), "red": (158, 28, 26),
    "purple": (74, 34, 118), "black": (24, 26, 30), "white": (228, 230, 230),
}


def pads(kind, o):
    """solder pads (x, y, w, h) under a component, and its printed outline (w, h)"""
    if kind in ("r", "c", "led"):
        return [(-0.36, 0, 0.3, 0.42), (0.36, 0, 0.3, 0.42)], (1.12, 0.6)
    if kind == "soic":
        n, w, d = o.get("n", 8) // 2, o.get("w", 1.1), o.get("d", 1.3)
        s = d * 0.78 / max(1, n - 1)
        return [(sx * (w / 2 + 0.14), (i - (n - 1) / 2) * s, 0.34, min(0.16, s * 0.6)) for sx in (-1, 1) for i in range(n)], None
    if kind == "qfp":
        n, s = o.get("n", 8), o.get("s", 1.6)
        p = s * 0.82 / (n - 1)
        out = []
        for i in range(n):
            t = (i - (n - 1) / 2) * p
            out += [(sx * (s / 2 + 0.13), t, 0.3, p * 0.55) for sx in (-1, 1)] + [(t, sy * (s / 2 + 0.13), p * 0.55, 0.3) for sy in (-1, 1)]
        return out, None
    if kind == "sot23":
        return [(-0.2, -0.24, 0.18, 0.2), (0.2, -0.24, 0.18, 0.2), (0, 0.24, 0.18, 0.2)], None
    if kind == "sot223":
        return [(-0.45, -0.62, 0.24, 0.3), (0, -0.62, 0.24, 0.3), (0.45, -0.62, 0.24, 0.3), (0, 0.62, 0.8, 0.34)], None
    if kind == "xtal":
        return [(-0.5, 0, 0.3, 0.3), (0.5, 0, 0.3, 0.3)], (o.get("w", 1.5) + 0.14, 0.72)
    if kind == "ecap":
        r = o.get("r", 0.45)
        return [(-r * 0.9, 0, r * 0.7, r * 0.5), (r * 0.9, 0, r * 0.7, r * 0.5)], None
    if kind == "trim":
        return [], (0.98, 0.98)
    if kind == "tact":
        s = o.get("s", 0.8)
        return [(sx * (s / 2 + 0.08), sy * s * 0.32, 0.22, 0.2) for sx in (-1, 1) for sy in (-1, 1)], None
    if kind == "castle":
        n, w, d = o["n"], o["w"], o["d"]
        s = d * 0.86 / (n - 1)
        return [(sx * (w / 2 + 0.05), (i - (n - 1) / 2) * s, 0.34, s * 0.62) for sx in (-1, 1) for i in range(n)], None
    return [], None


def row(names, x0, y, pitch=1.0):
    return [(x0 + i * pitch, y, n) for i, n in enumerate(names)]


def corners(w, d, inset=0.31, cx=0, cy=0, r=0.14):
    return [(cx + sx * (w / 2 - inset), cy + sy * (d / 2 - inset), r) for sx in (-1, 1) for sy in (-1, 1)]


def small(w, d, ink, pins, comps=(), silk=(), cx=0.0, holes=True, names=True, **more):
    """a sensor-sized module: one row of pins through the middle of the board"""
    xs = [p[0] for p in pins]
    b = dict(w=w, d=d, cx=cx, cy=0.0, ink=ink, pins=[(x, 0, n) for x, n in pins], comps=list(comps), silk=list(silk),
             holes=corners(w, d, cx=cx) if holes is True else (holes or []), names=0.46 if names else 0)
    b.update(more)
    return b


def P(names, x0):
    return [(x0 + i, n) for i, n in enumerate(names.split())]


BOARDS = {}

BOARDS["adxl335"] = small(6.0, 4.2, "blue", P("VCC X Y Z GND ST", -2.5), [
    ("qfp", 0.25, 1.35, 0, dict(n=4, s=1.15)), ("sot23", -2.05, 1.4, 0, {}), ("c", 1.45, 1.45, 0, {}), ("c", 1.95, 1.45, 0, {})],
    [("ADXL335", 0, -1.05, 0.3), ("3-AXIS", 0, -1.48, 0.2)], holes=corners(6.0, 4.2, 0.32))
BOARDS["bme280"] = small(3.8, 3.2, "blue", P("VCC GND SDA SCL", -1.5), [
    ("c", -1.15, -0.62, 90, {}), ("c", 1.15, -0.62, 90, {}), ("r", 0.62, 1.12, 0, {}), ("r", -0.62, 1.12, 0, {})],
    [("BME280", 0, -1.42, 0.24)], holes=[(-1.5, 1.2, 0.2), (1.5, 1.2, 0.2)])
BOARDS["bmp280"] = small(3.8, 3.2, "purple", P("VCC GND SDA SCL", -1.5), [
    ("c", -1.15, -0.62, 90, {}), ("c", 1.15, -0.62, 90, {}), ("r", 0.62, 1.12, 0, {}), ("r", -0.62, 1.12, 0, {})],
    [("BMP280", 0, -1.42, 0.24)], holes=[(-1.5, 1.2, 0.2), (1.5, 1.2, 0.2)])
BOARDS["boost"] = small(10.2, 5.2, "blue", [(-3.5, "IN+"), (-2.5, "IN-"), (2.5, "OUT-"), (3.5, "OUT+")], [
    ("ecap", -4.25, 1.75, 0, dict(r=0.42, h=0.95)), ("ecap", 4.25, 1.75, 0, dict(r=0.42, h=0.95)),
    ("c", -4.2, 0.9, 0, {}), ("c", 4.25, 0.9, 0, {})],
    [("MT3608", 0.2, -1.6, 0.3)], names=0.42)
BOARDS["captouch"] = small(4.8, 4.0, "red", P("VCC GND SIG", -1), [
    ("soic", 1.5, 1.05, 0, dict(n=6, w=0.55, d=0.62)), ("led", -1.45, 1.35, 0, dict(c="red")), ("c", 0.35, 1.35, 0, {}), ("r", -0.35, 0.95, 0, {})],
    [("TOUCH", 0, -1.78, 0.24)], art="touch")
BOARDS["dht11"] = small(5.4, 3.6, "blue", P("VCC DATA GND", -1), [
    ("r", -1.55, 1.05, 0, {}), ("c", 1.55, 1.05, 0, {}), ("led", 0.0, 1.35, 0, dict(c="red"))],
    [("DHT11", -1.95, -0.15, 0.3)])
BOARDS["ds3231"] = small(5.9, 4.5, "navy", P("32K SQW SCL SDA VCC GND", -2.5), [
    ("soic", 1.2, 1.42, 90, dict(n=16, w=0.85, d=1.35, t="DS3231")), ("soic", -1.0, 1.42, 90, dict(n=8, w=0.6, d=0.7)),
    ("r", -2.1, 1.25, 0, {}), ("led", 2.2, 1.3, 90, dict(c="red")), ("c", -0.05, 1.25, 90, {})], [("DS3231", -1.85, -2.0, 0.2)])
BOARDS["hall"] = small(4.4, 3.6, "blue", P("VCC GND OUT", -1), [
    ("soic", 1.25, 1.1, 0, dict(n=8, w=0.62, d=0.75, t="LM393")), ("led", -1.35, 1.25, 0, dict(c="green")), ("r", 0.0, 1.3, 0, {}),
    ("trim", 1.3, -0.95, 0, {}), ("r", -1.35, -1.15, 90, {})], [("HALL", -0.05, -1.55, 0.26)])
BOARDS["hc05"] = small(6.3, 3.8, "blue", P("VCC GND TXD RXD STATE EN", -2.5), [
    ("castle", -0.45, -0.98, 90, dict(n=12, w=1.3, d=4.0)), ("led", 2.45, -0.8, 90, dict(c="red")), ("sot23", 2.45, 1.2, 0, {}),
    ("c", 1.45, 1.25, 0, {}), ("r", -1.4, 1.25, 0, {}), ("tact", -2.5, 1.2, 0, dict(s=0.7))], [("HC-05", 0.1, 1.3, 0.32)])
BOARDS["hcsr501"] = small(4.9, 5.2, "green", P("VCC OUT GND", -1), [
    ("trim", -1.35, 1.75, 0, dict(c="orange")), ("trim", 0.0, 1.75, 0, dict(c="orange")), ("ecap", 1.45, 1.6, 0, dict(r=0.42, h=0.9)),
    ("sot23", -2.0, 0.95, 0, {}), ("r", 2.0, 0.55, 90, {})], [("HC-SR501", 0, 1.05, 0.26)])
BOARDS["ir"] = small(4.6, 3.6, "blue", P("VCC GND OUT", -1), [
    ("soic", -0.35, 1.22, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.55, 1.15, 0, {}), ("led", -1.65, 1.15, 90, dict(c="red")),
    ("led", 1.9, -0.55, 90, dict(c="green")), ("r", -1.8, -0.6, 90, {})], [], holes=[(-1.95, -1.45, 0.14), (1.95, -1.45, 0.14)])
BOARDS["joystick"] = small(5.6, 4.9, "black", P("VCC GND VRX VRY SW", -2), [
    ("r", 2.2, 1.35, 90, {})], [("JOYSTICK", 0, 1.95, 0.3)], names=0.46)
BOARDS["microsd"] = small(5.9, 3.8, "blue", P("VCC GND CS MOSI CLK MISO", -2.5), [
    ("sot223", 1.7, 1.2, 90, dict(t="AMS1117")), ("soic", -1.7, 1.2, 90, dict(n=14, w=0.62, d=1.2, t="LVC125A")), ("c", 0.25, 1.35, 0, {}),
    ("r", 0.25, 0.95, 0, {})], [("microSD", -1.78, -1.62, 0.22)])
BOARDS["mq2"] = small(5.6, 4.9, "blue", P("VCC GND DO AO", -2), [
    ("soic", -0.5, 1.5, 90, dict(n=8, w=0.62, d=0.85, t="LM393")), ("trim", 1.45, 1.45, 0, {}), ("led", -2.0, 1.4, 90, dict(c="red")),
    ("led", -2.6, 1.4, 90, dict(c="green")), ("r", 0.55, 1.5, 90, {})], [("MQ-2", 1.2, -2.1, 0.3)], cx=-0.5)
BOARDS["mq135"] = small(5.6, 4.9, "blue", P("VCC GND DO AO", -2), [
    ("soic", -0.5, 1.5, 90, dict(n=8, w=0.62, d=0.85, t="LM393")), ("trim", 1.45, 1.45, 0, {}), ("led", -2.0, 1.4, 90, dict(c="red")),
    ("led", -2.6, 1.4, 90, dict(c="green")), ("r", 0.55, 1.5, 90, {})], [("MQ-135", 1.15, -2.1, 0.24)], cx=-0.5)
BOARDS["mpu6050"] = small(8.0, 5.6, "blue", P("VCC GND SCL SDA XDA XCL AD0 INT", -3.5), [
    ("qfp", -0.3, 1.55, 0, dict(n=4, s=1.35, t="MPU")), ("sot23", 2.2, 2.05, 0, {}), ("c", 2.2, 1.55, 0, {}),
    ("c", -2.6, 2.05, 0, {}), ("r", -2.6, 1.35, 0, {}), ("led", 3.0, 1.05, 90, dict(c="green"))],
    [("MPU6050", 0, -1.15, 0.28), ("GY-521", 0, -1.62, 0.22)], names=0.34, holes=corners(8.0, 5.6, 0.34))
BOARDS["nrf24"] = small(7.72, 4.0, "black", P("GND VCC CE CSN SCK MOSI MISO IRQ", -3.5), [
    ("qfp", -0.9, -1.0, 0, dict(n=5, s=0.95, t="nRF24L01")), ("xtal", -2.6, -1.0, 0, dict(w=1.3)), ("c", 0.35, -0.75, 90, {}), ("c", 0.95, -1.1, 0, {}),
    ("c", 0.35, -1.5, 0, {}), ("r", -1.3, 1.2, 0, {}), ("c", 1.3, 1.2, 0, {})], [("nRF24L01+", 0, 1.62, 0.26)], art="antenna",
    ant=(1.55, -1.65, 3.5, -0.55))
BOARDS["ph"] = small(8.0, 5.8, "blue", P("TO DO PO GND GND VCC", -2.5), [
    ("trim", -1.9, 1.72, 0, {}), ("trim", -0.55, 1.72, 0, {}), ("soic", 2.35, 1.5, 90, dict(n=8, w=0.62, d=0.95, t="TL082")),
    ("c", 1.15, 1.85, 0, {}), ("r", 1.15, 1.15, 0, {}), ("led", 3.2, 1.1, 90, dict(c="red")), ("r", 3.2, 1.85, 90, {})],
    [("PH-4502C", -0.2, -1.35, 0.26)], holes=corners(8.0, 5.8, 0.34))
BOARDS["pir"] = small(4.9, 5.2, "green", P("VCC OUT GND", -1), [
    ("soic", -1.3, 1.6, 90, dict(n=16, w=0.7, d=1.4, t="BISS0001")), ("ecap", 1.6, 1.55, 0, dict(r=0.42, h=0.85)), ("r", 0.35, 1.5, 90, {})],
    [("PIR", 0, 2.15, 0.28)])
BOARDS["rain"] = small(5.0, 4.2, "blue", P("VCC GND DO AO", -1.5), [
    ("soic", -0.4, 1.45, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.5, 1.4, 0, {}), ("led", -1.8, 1.45, 90, dict(c="red")),
    ("led", -1.9, -0.85, 90, dict(c="green")), ("r", 0.9, -0.85, 0, {})],
    [("RAIN", 0.25, -1.3, 0.24)], holes=corners(5.0, 4.2, 0.3) + [(-0.9, -1.75, 0.11), (0.9, -1.75, 0.11)])
BOARDS["relay"] = small(8.6, 5.9, "blue", [], [
    ("r", -2.55, -1.2, 90, {}), ("led", -2.55, -2.3, 90, dict(c="red")), ("led", -3.15, -2.3, 90, dict(c="green")), ("sot23", -3.2, -1.2, 0, {}),
    ("term", 2.5, 1.65, 180, dict(n=3))], [("5V RELAY", -1.4, 2.35, 0.36), ("COM  NO  NC", 2.0, 0.55, 0.26)], cx=0.5)
BOARDS["relay"]["pins"] = [(-2, 0, "VCC"), (-1, 0, "GND"), (0, 0, "IN"), (1, 0, ""), (2, 0, ""), (3, 0, "")]
BOARDS["rfid"] = small(8.4, 5.7, "blue", P("VCC RST GND MISO MOSI SCK SDA IRQ", -3.5), [
    ("qfp", -2.35, 1.6, 0, dict(n=8, s=1.05, t="RC522")), ("xtal", -0.65, 1.65, 0, dict(w=1.2)), ("c", 0.55, 1.35, 0, {}), ("c", 0.55, 1.85, 0, {}),
    ("led", 2.95, 1.6, 90, dict(c="red")), ("r", 1.55, 1.6, 90, {}), ("r", 2.1, 1.6, 90, {})], [("RFID-RC522", 0, -1.5, 0.42)], art="coil")
BOARDS["rfid"]["pins"] = [(-3.5, 0, "3V3"), (-2.5, 0, "GND"), (-1.5, 0, "SDA"), (-0.5, 0, "SCK"), (0.5, 0, "MOSI"), (1.5, 0, "MISO"), (2.5, 0, "IRQ"), (3.5, 0, "RST")]
BOARDS["rotary"] = small(4.9, 4.3, "blue", [(-2, "1"), (-1, "2"), (0, "COM"), (1, "3"), (2, "4")], [], [("ROTARY SWITCH", 0, 1.35, 0.26)])
BOARDS["rotaryencoder"] = small(5.0, 4.0, "black", P("VCC GND CLK DT SW", -2), [
    ("r", -0.7, 1.3, 0, {}), ("r", 0.7, 1.3, 0, {})], [("ENCODER", 0, 1.72, 0.22)])
BOARDS["sound"] = small(4.9, 3.9, "red", P("VCC GND OUT", -1), [
    ("soic", -0.35, 1.2, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.4, 1.02, 0, {}), ("led", -1.7, 1.2, 90, dict(c="red")),
    ("led", 1.7, -0.9, 90, dict(c="green")), ("c", -1.8, -0.9, 90, {})], [("SOUND", 0, -1.72, 0.22)])
BOARDS["soil"] = small(4.9, 3.4, "blue", P("VCC GND SIG", -1), [
    ("sot23", 0.75, 1.1, 0, {}), ("r", -0.55, 1.1, 0, {}), ("led", -1.6, 1.0, 90, dict(c="red")), ("r", 1.6, 1.0, 90, {})],
    [("SOIL MOISTURE", 0, -0.72, 0.26)])
BOARDS["dht22"] = small(5.4, 3.6, "white", P("VCC DATA GND", -1), [
    ("r", -1.55, 1.05, 0, {}), ("c", 1.55, 1.05, 0, {})], [])
BOARDS["flame"] = small(5.0, 4.2, "red", P("VCC GND DO AO", -1.5), [
    ("soic", -0.4, 1.35, 90, dict(n=8, w=0.62, d=0.8, t="LM393")), ("trim", 1.45, 1.3, 0, {}), ("led", -1.8, 1.4, 90, dict(c="red")),
    ("led", -2.15, -0.9, 90, dict(c="green")), ("r", 1.8, -0.9, 90, {})], [("FLAME", 0.0, -1.1, 0.24)])
BOARDS["turbidity"] = small(5.0, 3.4, "blue", P("VCC GND SIG", -1), [
    ("sot23", 0.75, 1.12, 0, {}), ("r", -0.55, 1.12, 0, {}), ("led", -1.65, 1.0, 90, dict(c="red")), ("r", 1.7, 1.0, 90, {})],
    [("TURBIDITY", 0.2, -1.0, 0.22)], holes=corners(5.0, 3.4, 0.3))
BOARDS["water"] = small(5.4, 3.0, "red", P("VCC GND SIG", -1), [
    ("led", -1.9, 0.95, 90, dict(c="red")), ("r", 1.9, 0.9, 90, {}), ("sot23", 0.0, 1.05, 0, {})], [("WATER LEVEL", 0, -0.95, 0.26)], holes=[(-2.3, -1.05, 0.2), (2.3, -1.05, 0.2)])
BOARDS["buck"] = small(10.0, 5.4, "blue", [(-3.5, "IN+"), (-2.5, "IN-"), (2.5, "OUT-"), (3.5, "OUT+")], [
    ("ecap", -3.6, 1.65, 0, dict(r=0.75, h=1.6)), ("ecap", 3.6, 1.65, 0, dict(r=0.75, h=1.6)), ("r", 2.0, -0.95, 0, {}), ("led", -1.2, -1.9, 0, dict(c="red"))],
    [("LM2596", 0.0, 0.05, 0.3)], names=0.42)
BOARDS["bbps"] = small(6.9, 3.6, "black", [(-1, "GND"), (0, "3V3"), (1, "5V")], [
    ("sot223", 0.3, 1.02, 90, dict(t="AMS1117")), ("ecap", 1.55, -0.95, 0, dict(r=0.42, h=0.85)), ("ecap", 2.6, -0.95, 0, dict(r=0.42, h=0.85)),
    ("led", 2.95, 0.55, 90, dict(c="green")), ("r", 2.35, 0.55, 90, {}), ("sot223", -1.45, 1.02, 90, dict(t="AMS1117"))],
    [("BREADBOARD POWER", 0.2, -1.62, 0.22)], holes=[(-3.1, 1.45, 0.2), (3.1, 1.45, 0.2)])
BOARDS["l298n"] = small(11.6, 6.6, "red", [], [
    ("ecap", 4.35, -1.7, 0, dict(r=0.85, h=1.9)), ("sot223", -3.6, -2.4, 0, dict(t="78M05")), ("led", -4.9, -1.2, 90, dict(c="red")),
    ("r", -4.3, -1.2, 90, {}), ("term", -4.5, 1.6, 180, dict(n=3)), ("term", 4.0, 1.6, 180, dict(n=4))],
    [("L298N MOTOR DRIVER", 0, 2.75, 0.32)], holes=corners(11.6, 6.6, 0.45))
BOARDS["l298n"]["pins"] = [(-5.5, 0, "VCC"), (-4.5, 0, "GND"), (-3.5, 0, "ENA"), (-2.5, 0, "IN1"), (-1.5, 0, "IN2"), (-0.5, 0, "ENB"), (0.5, 0, "IN3"),
                           (1.5, 0, "IN4"), (2.5, 0, "OUT1"), (3.5, 0, "OUT2"), (4.5, 0, "OUT3"), (5.5, 0, "OUT4")]

# boards that stand up: x runs right, y runs up the board; the pins are a bent row along the bottom edge
I2C = P("VCC GND SDA SCL", -1.5)


def up(w, h, ink, pins, comps=(), silk=(), holes=True, **more):
    b = dict(w=w, d=h, cx=0.0, cy=h / 2, ink=ink, pins=[(x, 0.32, n) for x, n in pins], comps=list(comps), silk=list(silk),
             holes=[q for q in corners(w, h, 0.36, 0, h / 2, 0.17) if w > 5 or q[1] > 1] if holes is True else holes, names=0.36, upright=True)
    b.update(more)
    return b


BOARDS["hcsr04"] = up(9.4, 4.0, "blue", P("VCC TRIG ECHO GND", -1.5), [("xtal", 0, 3.35, 0, dict(w=1.2))], [("HC-SR04", 0, 2.75, 0.34)], holes=corners(9.4, 4.0, 0.36, 0, 2.0, 0.17))
BOARDS["lcd1602"] = up(9.2, 4.3, "green", I2C, [], [])
BOARDS["lcd2004"] = up(10.8, 5.4, "green", I2C, [], [])
BOARDS["oled096"] = up(4.6, 3.4, "navy", I2C, [], [])
BOARDS["oled130"] = up(4.6, 3.75, "navy", I2C, [], [])
BOARDS["tft24"] = up(6.8, 5.75, "red", I2C, [], [])
BOARDS["tft35"] = up(9.6, 7.15, "red", I2C, [], [])
BOARDS["nokia5110"] = up(4.9, 3.95, "red", I2C, [], [])
BOARDS["epaper"] = up(4.9, 4.1, "blue", I2C, [], [])
BOARDS["seg4"] = up(13.2, 4.85, "black", [(x - 5.5, n) for x, n in enumerate("D1 D2 D3 D4 A B C D E F G DP".split())], [], [])
BOARDS["matrix8x8"] = up(16.6, 7.1, "black", [(x - 7.5, n) for x, n in enumerate(["R%d" % i for i in range(1, 9)] + ["C%d" % i for i in range(1, 9)])], [
    ("soic", -5.6, 3.6, 0, dict(n=24, w=1.2, d=2.6, t="MAX7219", tr=90)), ("ecap", -4.1, 5.3, 0, dict(r=0.45, h=0.8)), ("c", -4.1, 2.6, 0, {}), ("r", -4.1, 3.4, 0, {}),
    ("soic", 5.6, 3.6, 0, dict(n=24, w=1.2, d=2.6, t="74HC595", tr=90)), ("c", 4.1, 2.6, 0, {}), ("r", 4.1, 3.4, 0, {})], [("8x8 LED MATRIX", 5.4, 6.4, 0.34)])
BOARDS["neopixel"] = dict(w=10.6, d=1.8, cx=0, cy=0, ink="black", pins=[], comps=[], silk=[], holes=[], names=0, art="neo", copper=False)

# development boards. fit = how much the editor squeezes the model so its legs land in the holes;
# everything here is drawn at its final size and stretched back by the builder.
FIT = {"nano": (11 / 10, 1.5 / 1.7), "pico": (11 / 16, 2.5 / 2.8), "esp32": (11 / 18.5, 2.5 / 4.1), "esp8266": (11 / 18, 2.5 / 3.8)}
TWELVE_F = "3V3 5V GND VIN A0 A1 A2 A3 A4 A5 D13 D12".split()
TWELVE_B = ["D%d" % i for i in range(12)]


def slim(w, d, ink, yrow, comps, silk, **more):
    b = dict(w=w, d=d, cx=0, cy=0, ink=ink, pins=row(TWELVE_F, -5.5, -yrow) + row(TWELVE_B, -5.5, yrow), comps=comps, silk=silk,
             holes=more.pop("holes", []), names=more.pop("names", 0.42))
    b.update(more)
    return b


BOARDS["nano"] = slim(14.3, 4.24, "blue", 1.5, [
    ("qfp", -0.4, 0, 45, dict(n=8, s=1.15, t="MEGA328P")), ("tact", 2.6, 0, 0, dict(s=0.8)), ("usbmini", -6.4, 0, 0, {}),
    ("led", 3.75, 0.42, 90, dict(c="green")), ("led", 4.25, 0.42, 90, dict(c="yellow")), ("led", 3.75, -0.42, 90, dict(c="red")), ("led", 4.25, -0.42, 90, dict(c="yellow")),
    ("soic", -3.9, 0, 0, dict(n=16, w=0.7, d=1.3, t="CH340", tr=90)), ("c", -2.6, 0.3, 90, {}), ("c", -2.1, -0.3, 90, {}), ("icsp", 6.1, 0, 0, {})],
    [("NANO", 5.1, 0, 0.32, 90)], names=0.4, holes=[(-6.85, 1.8, 0.15), (-6.85, -1.8, 0.15), (6.85, 1.8, 0.15), (6.85, -1.8, 0.15)])
BOARDS["esp32"] = slim(12.8, 5.85, "black", 2.5, [
    ("module", 3.35, 0, 0, dict(w=4.4, d=3.6, t=["ESP32-WROOM-32"])), ("usbmicro", -5.75, 0, 0, {}), ("tact", -5.3, 1.45, 0, dict(s=0.62)), ("tact", -5.3, -1.45, 0, dict(s=0.62)),
    ("soic", -3.6, 0.75, 0, dict(n=16, w=0.75, d=1.2, t="CP2102", tr=90)), ("sot223", -3.6, -0.85, 90, dict(t="AMS1117")), ("led", -2.0, 1.1, 90, dict(c="red")),
    ("led", -1.5, 1.1, 90, dict(c="blue")), ("ecap", -1.75, -1.0, 0, dict(r=0.36, h=0.5)), ("r", -2.2, 0.1, 0, {})], [("ESP32", 0.05, -0.2, 0.36, 90)], names=0.44)
BOARDS["esp8266"] = slim(12.8, 5.62, "navy", 2.5, [
    ("module", 3.45, 0, 0, dict(w=4.0, d=3.5, t=["ESP8266MOD", "WiFi 2.4 GHz"])), ("usbmicro", -5.75, 0, 0, {}), ("tact", -5.3, 1.45, 0, dict(s=0.62)), ("tact", -5.3, -1.45, 0, dict(s=0.62)),
    ("soic", -3.6, 0.7, 0, dict(n=16, w=0.75, d=1.3, t="CH340G", tr=90)), ("sot223", -3.6, -0.85, 90, dict(t="AMS1117")), ("led", -2.0, 1.1, 90, dict(c="blue")),
    ("c", -1.9, -0.9, 0, {}), ("r", -1.9, -0.2, 0, {})], [("NodeMCU", 0.55, 0, 0.42, 90)], names=0.42)
BOARDS["pico"] = slim(13.06, 6.25, "green", 2.5, [
    ("usbmicro", -5.95, 0, 0, {}), ("tact", -3.0, 0.75, 0, dict(s=0.85, c="white")), ("qfp", 1.4, 0, 0, dict(n=14, s=1.75, t="RP2040")), ("soic", -0.9, 0, 0, dict(n=8, w=0.75, d=0.9, t="FLASH")),
    ("xtal", 3.3, 0.6, 90, dict(w=1.0)), ("led", -4.4, 1.3, 90, dict(c="green")), ("c", 2.7, -0.75, 90, {}), ("c", 0.05, 1.1, 0, {}), ("c", 0.1, -1.1, 0, {}), ("r", -1.9, -1.1, 0, {}),
    ("soic", -2.9, -0.8, 0, dict(n=6, w=0.6, d=0.7))], [("Pico", 4.75, 0, 0.62, 90)], names=0.46, castellated=True)

BOARDS["arduino"] = dict(w=26.8, d=20.9, cx=0, cy=0, ink="teal", pins=row(["D%d" % i for i in range(14)], -12.6, 9.25) + row(["A%d" % i for i in range(6)], -11.6, -9.25)
                         + row(["VIN", "GND", "5V", "3V3"], -1.6, -9.25), holes=[(-4.1, -8.7, 0.42), (12.3, 9.3, 0.42), (12.3, -9.3, 0.42), (3.0, 9.3, 0.42)], names=1.0, name_size=0.46, comps=[
    ("dip", 4.4, -4.6, 0, dict(n=28, pitch=0.92, row=2.6, t="ATMEGA328P-PU")), ("usbb", -13.0, 4.6, 0, {}), ("jack", -12.0, -5.6, 0, {}),
    ("ecap", -6.9, -5.6, 0, dict(r=1.05, h=1.8)), ("ecap", -4.4, -5.6, 0, dict(r=1.05, h=1.8)), ("qfp", -7.4, 3.0, 0, dict(n=8, s=1.9, t="16U2")),
    ("xtal", -7.6, 0.4, 0, dict(w=2.6)), ("xtal", -2.4, -2.2, 0, dict(w=2.6)), ("tact", -8.9, 7.0, 0, dict(s=1.7, c="red")), ("sot223", -10.0, -0.9, 0, dict(t="1117")),
    ("icsp", 11.4, 0.2, 0, dict(big=1)), ("icsp", -5.5, 6.7, 90, dict(big=1)), ("led", 9.9, 4.6, 0, dict(c="green")), ("led", -2.4, 5.4, 0, dict(c="yellow")),
    ("led", -2.4, 4.5, 0, dict(c="yellow")), ("led", -2.4, 3.6, 0, dict(c="yellow")), ("r", -4.6, 1.9, 90, {}), ("r", -3.9, 1.9, 90, {}), ("c", -4.6, 3.6, 0, {}),
    ("c", 1.2, -1.7, 90, {}), ("c", 9.2, -1.7, 90, {}), ("r", 6.0, -1.9, 0, {}), ("soic", 9.2, 1.4, 0, dict(n=8, w=1.1, d=1.3, t="LM358"))],
    silk=[("ARDUINO", 4.0, 5.9, 1.35), ("UNO", 3.7, 3.6, 1.9), ("DIGITAL", 1.6, 7.1, 0.5), ("ANALOG IN", -9.1, -7.3, 0.46), ("POWER", -0.1, -7.3, 0.46), ("ON", 11.2, 4.6, 0.46),
          ("L", -3.6, 5.4, 0.42), ("TX", -3.6, 4.5, 0.42), ("RX", -3.6, 3.6, 0.42), ("RESET", -8.9, 5.55, 0.4)],
    outline=[(-13.4, -10.45), (12.0, -10.45), (12.7, -9.75), (12.7, -7.2), (13.4, -6.5), (13.4, 6.2), (12.7, 6.9), (12.7, 9.75), (12.0, 10.45), (-13.4, 10.45)])
MEGA_F = [(-12.9 + i * 25.8 / 9, n) for i, n in enumerate("A0 A1 A2 A3 A4 A5 GND VIN 5V 3V3".split())]
MEGA_B = [(-13.5 + i * 27.0 / 13, "D%d" % i) for i in range(14)]
BOARDS["m2560"] = dict(w=30.0, d=10.6, cx=0, cy=0, ink="teal", pins=[(x, -4.6, n) for x, n in MEGA_F] + [(x, 4.6, n) for x, n in MEGA_B], names=0.85, name_size=0.4,
                       holes=[(-14.4, 3.3, 0.3), (14.4, 3.3, 0.3), (14.4, -3.3, 0.3)], comps=[
    ("usbb", -14.0, 1.4, 0, dict(k=0.62)), ("jack", -13.6, -1.7, 0, dict(k=0.62)), ("qfp", 0.6, 0, 45, dict(n=16, s=2.9, t="ATMEGA2560")), ("qfp", -7.2, 1.2, 0, dict(n=8, s=1.4, t="16U2")),
    ("ecap", -9.9, -1.8, 0, dict(r=0.7, h=1.2)), ("ecap", -8.2, -1.8, 0, dict(r=0.7, h=1.2)), ("xtal", -4.6, -1.6, 0, dict(w=2.2)), ("xtal", -9.6, 1.2, 0, dict(w=1.9)),
    ("tact", 11.6, 0.4, 0, dict(s=1.3, c="red")), ("icsp", 8.9, 0, 0, {}), ("sot223", -5.9, -1.9, 0, dict(t="1117")), ("led", -3.6, 2.2, 0, dict(c="yellow")), ("led", -3.6, 1.6, 0, dict(c="yellow")),
    ("led", -3.6, 1.0, 0, dict(c="green")), ("c", 3.3, -1.8, 0, {}), ("c", 3.3, 1.8, 0, {}), ("r", -1.9, 0.9, 90, {})],
    silk=[("ARDUINO", 5.6, 2.0, 0.72), ("MEGA 2560", 5.9, -2.0, 0.72), ("RESET", 11.6, -0.9, 0.34)])
LEO_F = [(-8.4 + i * 16.8 / 9, n) for i, n in enumerate("A0 A1 A2 A3 A4 A5 GND VIN 5V 3V3".split())]
LEO_B = [(-9.0 + i * 18.0 / 13, "D%d" % i) for i in range(14)]
BOARDS["leonardo"] = dict(w=21.0, d=8.6, cx=0, cy=0, ink="teal", pins=[(x, -3.6, n) for x, n in LEO_F] + [(x, 3.6, n) for x, n in LEO_B], names=0.8, name_size=0.38,
                          holes=[(-10.0, 2.6, 0.25), (10.0, 2.6, 0.25), (10.0, -2.6, 0.25)], comps=[
    ("usbmicro", -9.9, 1.0, 0, dict(k=1.3)), ("jack", -9.4, -1.5, 0, dict(k=0.52)), ("qfp", -0.4, 0, 45, dict(n=11, s=2.0, t="32U4")), ("ecap", -6.3, -1.4, 0, dict(r=0.58, h=1.0)),
    ("ecap", -4.8, -1.4, 0, dict(r=0.58, h=1.0)), ("xtal", -3.4, 0.9, 0, dict(w=1.7)), ("tact", 8.4, 0.3, 0, dict(s=1.1, c="red")), ("icsp", 6.5, 0, 0, {}),
    ("led", -5.4, 1.6, 0, dict(c="yellow")), ("led", -5.4, 1.0, 0, dict(c="yellow")), ("led", -5.4, 0.4, 0, dict(c="green")), ("sot223", -7.4, 0.9, 0, dict(t="1117")),
    ("c", 1.8, 1.4, 0, {}), ("c", 1.8, -1.4, 0, {})], silk=[("ARDUINO", 3.7, 0.55, 0.56), ("LEONARDO", 3.7, -0.35, 0.44), ("RESET", 8.4, -0.85, 0.3)])
