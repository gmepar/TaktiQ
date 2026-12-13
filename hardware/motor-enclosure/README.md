# TaktiQ Motor enclosure (3D print)

Print-ready enclosure for the TaktiQ Motor (vibration + surface temperature). It matches the concept
sheet in `frontend/design/devices.html`: 44 × 44 mm, 79 mm tall with the base.

| File | Part | Size (mm) |
|---|---|---|
| `motor-shell.stl` | Body, status ring and cap in one piece. 2 mm walls, open at the bottom | 44 × 44 × 69 |
| `motor-base.stl` | Ø44 base disc with a pocket for a Ø32 pot magnet and a lip that locates the shell | 44 × 44 × 17 |
| `motor-light-pipe.stl` | Insert for the 3 × 30 mm front slot, with a flange that stops it from the inside | 5.7 × 32.7 × 2.8 |

Holes in the shell: Ø8 button (top), Ø8.2 M8 connector (right side), 3 × 30 mm light-pipe slot (front),
2 × Ø3.2 screw holes near the bottom (left and back) that hold the shell on the base lip.

## Printing

The STLs are already in print orientation, so you don't need to rotate them.

| Part | Orientation | Settings |
|---|---|---|
| Shell | Upside down, flat top on the bed | PETG or ASA, 0.2 mm layers, 5 walls (solid 2 mm), no supports. **Orange ring:** add a filament change at **6.0 mm** (orange) and again at **9.0 mm** (graphite) |
| Base | Magnet pocket down | 100% infill (a stiff base passes vibration to the sensor). The pocket roof is a Ø32 mm bridge: turn on bridging, or add supports inside the pocket only |
| Light pipe | Flange down | Clear or natural PETG, 100% infill |

## Parts to buy

- Ø32 mm pot magnet, about 7 mm tall, with a countersunk centre hole (M4 or M5)
- M4 or M5 countersunk screw, about 16 mm, plus a nut or a metal standoff
- 2 × M3 × 8 self-tapping screws
- M8 4-pin panel connector (optional clamp CT probe), a Ø8 momentary push button, a 3 mm LED behind the light pipe

## Assembly

1. Glue the magnet into the pocket with epoxy, countersink facing out.
2. Put the screw through the magnet and the base floor and clamp the accelerometer board on top with a nut or
   metal standoff. Mounted this way, vibration travels through metal into the sensor, not through plastic.
3. Push the light pipe into the front slot from the inside.
4. Slide the shell over the base lip. Drill 2.5 mm through the two side holes into the lip, then fit the M3 screws.

## Changing the design

All dimensions are at the top of `generate-stl.mjs`. Run `node generate-stl.mjs` to rebuild the three STLs.
The script stops with an error if a mesh is not watertight.
