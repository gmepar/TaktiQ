// Minimal case for an ESP32 DevKit V1 (30-pin) with a GY-521 soldered underneath.
// Two parts, both print without supports: base (open side up), lid (flat side down).
// Outer size with defaults: about 55.5 x 32.5 x 17.5 mm (lid on).
$fn = 40;

// ---- Board stack (mm): measure yours with calipers if the fit is off ----
pcb_l    = 51.5;  // DevKit PCB length (antenna end -> USB end)
pcb_w    = 28.5;
pcb_t    = 1.6;
under_h  = 8.5;   // header spacer + pin length below the PCB; the pin tips stand on the floor.
                  // Trim all pins to ~3 mm below the GY-521 and set this to ~7 for a lower case.
top_h    = 5.0;   // free space above the PCB (buttons, USB socket, module)
module_h = 3.2;   // ESP-WROOM-32 metal can height above the PCB; the lid rib presses on it
usb_w    = 11;    // micro-USB opening
usb_h    = 7;
usb_z    = 1.5;   // USB socket centre above the PCB top

// ---- Case ----
wall = 1.6; floor_t = 1.2; lid_t = 1.2; r = 2;
clr   = 0.4;   // board-to-wall clearance
fit   = 0.15;  // lid lip press-fit gap
lip_h = 1.5; lip_t = 1.2;
press = 0.2;   // rib preload on the module so the board can't rattle (matters for vibration)

in_l = pcb_l + 2 * clr;  in_w = pcb_w + 2 * clr;  in_h = under_h + pcb_t + top_h;
out_l = in_l + 2 * wall; out_w = in_w + 2 * wall; base_h = floor_t + in_h;
usb_bottom = floor_t + under_h + pcb_t + usb_z - usb_h / 2;

module rounded(l, w, h) linear_extrude(h) offset(r) offset(-r) square([l, w]);

module base() difference() {
  rounded(out_l, out_w, base_h);
  translate([wall, wall, floor_t]) cube([in_l, in_w, in_h + 1]);
  // USB slot at the end away from the antenna, open at the top so the board drops straight in
  translate([out_l - wall - 1, (out_w - usb_w) / 2, usb_bottom]) cube([wall + 2, usb_w, base_h]);
}

module lid() {
  rounded(out_l, out_w, lid_t);
  li_l = in_l - 2 * fit; li_w = in_w - 2 * fit;
  translate([wall + fit, wall + fit, lid_t]) difference() {
    cube([li_l, li_w, lip_h]);
    translate([lip_t, lip_t, -1]) cube([li_l - 2 * lip_t, li_w - 2 * lip_t, lip_h + 2]);
    translate([li_l - lip_t - 1, (li_w - usb_w) / 2, -1]) cube([lip_t + 2, usb_w, lip_h + 2]);  // USB gap
  }
  // Rib over the WROOM can (antenna end). Line up the lip's USB gap with the base's USB slot.
  translate([wall + clr + 10, wall + clr + pcb_w / 2 - 6, lid_t]) cube([12, 12, top_h - module_h + press]);
}

base();
translate([0, out_w + 6, 0]) lid();
