/*
 * Areon astronomical regression tests
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Run with: node --test tests/astronomy.test.js
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const astro = require("../assets/astronomy.js");

function close(actual, expected, tolerance) {
    assert.ok(Math.abs(actual - expected) <= tolerance,
        `Expected ${actual} within ${tolerance} of ${expected}`);
}

test("NASA Mars24 worked example: 2000-01-06 UTC", () => {
    const ms = Date.UTC(2000, 0, 6);
    const time = astro.marsTime(ms);
    assert.equal(astro.clock(time.mtc), "23:59:39");
    assert.equal(astro.clock(time.ltst), "23:38:54");
    close(time.ls, 277.18758, 0.00005);
    close(time.subsolarLatitude, -25.22825, 0.00005);
    close(time.msd, 44795.9997604, 0.000001);
    assert.equal(time.northSeason, "Winter");
    assert.equal(time.southSeason, "Summer");
});

test("NASA Mars24 worked example: Spirit pre-landing local midnight", () => {
    const ms = Date.UTC(2004, 0, 3, 13, 46, 31);
    // 184.702° west is equivalent to 175.298° east.
    const time = astro.marsTime(ms, 175.298);
    assert.ok(Math.min(time.ltst, 24 - time.ltst) < 1 / 3600);
});

test("Leap-second table matches the two UTC epochs", () => {
    close(astro.ttOffset(Date.UTC(2000, 0, 6)), 64.184, 1e-10);
    close(astro.ttOffset(Date.UTC(2017, 0, 1)), 69.184, 1e-10);
    close(astro.ttOffset(Date.UTC(2016, 11, 31)), 68.184, 1e-10);
});

test("One mean Martian solar day advances the MSD by one", () => {
    const ms = Date.UTC(2026, 11, 25);
    close(astro.marsTime(ms + astro.DAY_MS * astro.SOL_DAYS).msd -
        astro.marsTime(ms).msd, 1, 1e-8);
});

test("Local mean solar time uses east-positive longitude", () => {
    const ms = Date.UTC(2026, 11, 25);
    const base = astro.marsTime(ms);
    const east = astro.marsTime(ms, 45);
    close(east.lmst, astro.mod(base.mtc + 3, 24), 1e-10);
    assert.throws(() => astro.marsTime(ms, 181), RangeError);
});

test("Kepler solver satisfies Kepler's equation", () => {
    for (const e of [0, 0.017, 0.094]) {
        for (const mean of [-3, -1, 0, 1, 3]) {
            const eccentric = astro.solveKepler(mean, e);
            close(eccentric - e * Math.sin(eccentric), mean, 1e-11);
        }
    }
});

test("Orbit paths close, and 3D heliocentric radii are realistic", () => {
    const ms = Date.UTC(2026, 11, 25);
    const path = astro.orbitPath("mars", ms);
    close(path[0].x, path.at(-1).x, 1e-12);
    close(path[0].y, path.at(-1).y, 1e-12);
    for (const point of path) {
        const r = Math.hypot(point.x, point.y, point.z);
        assert.ok(r > 1.37 && r < 1.68);
    }
});

test("Geometric measurements stay physically plausible", () => {
    for (let month = 0; month < 12; month++) {
        const g = astro.geometry(Date.UTC(2027, month, 15));
        assert.ok(g.distanceAU > 0.35 && g.distanceAU < 2.7);
        assert.ok(g.illumination >= 80 && g.illumination <= 100);
        assert.ok(g.diameterArcsec > 3 && g.diameterArcsec < 26);
        assert.ok(g.lightMinutes > 2 && g.lightMinutes < 23);
        close(g.distanceAU * astro.AU_KM, g.distanceKM, 1e-5);
    }
});

test("Opposition search finds 2027 February crossing, not conjunction", () => {
    const epoch = Date.UTC(2026, 11, 25);
    const event = astro.nextOpposition(epoch);
    assert.ok(event > Date.UTC(2027, 1, 18));
    assert.ok(event < Date.UTC(2027, 1, 21));
    assert.ok(Math.abs(astro.oppositionOffset(event)) < 0.002);
    assert.ok(astro.geometry(event).elongation > 170);
    assert.ok(astro.nextOpposition(event + astro.DAY_MS) > event + 700 * astro.DAY_MS);
});

test("Clock wraps rounded midnight and supports negative angles", () => {
    assert.equal(astro.clock(23.999999), "00:00:00");
    assert.equal(astro.clock(-1), "23:00:00");
    assert.equal(astro.mod(-10, 360), 350);
});
