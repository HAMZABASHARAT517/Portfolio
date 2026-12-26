//! Welding consumable estimator.
//! Plain f64 in, f64 out, so the browser can call it with no glue code.
//! Build: rustc --target wasm32-unknown-unknown -O --crate-type cdylib weld.rs -o ../../wasm/weld.wasm
#![no_std]
#![allow(clippy::missing_safety_doc)]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    loop {}
}

/// tan(x) for 0 <= x <= pi/4 (Taylor series, error below 0.01 %).
#[inline(always)]
fn tan(x: f64) -> f64 {
    let x2 = x * x;
    let sin = x * (1.0 - x2 / 6.0 * (1.0 - x2 / 20.0 * (1.0 - x2 / 42.0)));
    let cos = 1.0 - x2 / 2.0 * (1.0 - x2 / 12.0 * (1.0 - x2 / 30.0 * (1.0 - x2 / 56.0)));
    sin / cos
}

/// Fillet weld cross-section in mm2, for an equal leg length in mm.
#[no_mangle]
pub extern "C" fn fillet_area(leg: f64) -> f64 {
    leg * leg / 2.0
}

/// Single-V butt cross-section in mm2: root gap rectangle plus the V.
#[no_mangle]
pub extern "C" fn butt_area(thickness: f64, gap: f64, angle_deg: f64) -> f64 {
    let half = angle_deg / 2.0 * core::f64::consts::PI / 180.0;
    thickness * gap + thickness * thickness * tan(half)
}

/// Weld metal left in the joint, in kg.
/// `extra_pct` covers cap reinforcement and over-welding.
#[no_mangle]
pub extern "C" fn deposit_kg(area_mm2: f64, length_m: f64, density_g_cm3: f64, extra_pct: f64) -> f64 {
    area_mm2 * length_m * density_g_cm3 / 1000.0 * (1.0 + extra_pct / 100.0)
}

/// Filler to buy, in kg, after spatter, slag and stub losses.
#[no_mangle]
pub extern "C" fn filler_kg(deposit: f64, efficiency_pct: f64) -> f64 {
    if efficiency_pct <= 0.0 {
        return 0.0;
    }
    deposit / (efficiency_pct / 100.0)
}
