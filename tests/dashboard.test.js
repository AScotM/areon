/*
 * Dependency-free DOM contract/integration tests for the Areon dashboard.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * This harness exercises the JavaScript behavior with a minimal simulated DOM.
 * It does not replace a real-browser layout or accessibility test.
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const astro = require("../assets/astronomy.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const code = fs.readFileSync(path.join(root, "assets/dashboard.js"), "utf8");

function harness() {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, "Document IDs must be unique");
    const downloads = [];
    let lastBlob = null;
    let callback = null;
    let now = Date.UTC(2026, 11, 25, 6);
    class FakeDate extends Date {
        static now() { return now; }
    }

    class Element {
        constructor(tag) {
            this.tag = tag;
            this.children = [];
            this.listeners = {};
            this.attributes = {};
            this.value = "";
            this.hidden = false;
            this.textContent = "";
            this.disabled = false;
            this.classList = { toggle() {} };
            this.width = 760;
            this.height = 510;
        }
        get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); }
        addEventListener(event, handler) { this.listeners[event] = handler; }
        dispatch(event) { this.listeners[event]?.({ target: this }); }
        append(child) { this.children.push(child); }
        replaceChildren(fragment) { this.children = [...fragment.children]; }
        setAttribute(name, value) { this.attributes[name] = value; }
        focus() {}
        click() {
            if (this.tag === "a") {
                downloads.push({ filename: this.download, blob: lastBlob });
            } else {
                this.dispatch("click");
            }
        }
        remove() {}
        getContext() {
            return new Proxy({}, {
                get(target, prop) {
                    if (prop === "createRadialGradient") return () => ({ addColorStop() {} });
                    return target[prop] ?? (() => {});
                }
            });
        }
    }

    const elements = Object.fromEntries(ids.map(id => [id, new Element(id)]));
    elements.longitude.value = "0";
    elements.location.value = "0";
    const document = {
        activeElement: null,
        body: new Element("body"),
        getElementById(id) {
            assert.ok(elements[id], `Missing document element: ${id}`);
            return elements[id];
        },
        createDocumentFragment: () => new Element("fragment"),
        createElement: tag => new Element(tag)
    };
    const context = {
        window: { AreonAstronomy: astro },
        document,
        Date: FakeDate,
        Blob,
        URL: {
            createObjectURL(blob) { lastBlob = blob; return "blob:test"; },
            revokeObjectURL() {}
        },
        setInterval(fn) { callback = fn; },
        setTimeout() {},
        console
    };
    vm.runInNewContext(code, context);
    return {
        elements, downloads,
        change(id, value, event = "change") {
            elements[id].value = value;
            elements[id].dispatch(event);
        },
        advance(ms) {
            now += ms;
            callback();
        }
    };
}

test("Dashboard initially renders the live clock, metrics and seven rows", () => {
    const { elements: e } = harness();
    assert.equal(e["mode-label"].textContent, "LIVE");
    assert.match(e.mtc.textContent, /^\d\d:\d\d:\d\d$/);
    assert.equal(e["outlook-rows"].children.length, 7);
    assert.match(e.distance.textContent, /M km$/);
    assert.match(e["opposition-date"].textContent, /2027-02-19 UTC/);
});

test("Date simulation, day stepping and live reset", () => {
    const h = harness();
    const e = h.elements;
    h.change("epoch", "2000-01-06T00:00");
    assert.equal(e.mtc.textContent, "23:59:39");
    assert.equal(e["mode-label"].textContent, "SIMULATION");
    h.advance(5000);
    assert.equal(e.mtc.textContent, "23:59:39", "Frozen epoch must not advance");
    e["next-day"].click();
    assert.match(e["utc-label"].textContent, /2000-01-07/);
    e["previous-day"].click();
    assert.match(e["utc-label"].textContent, /2000-01-06/);
    h.change("epoch", "2050-01-01T00:00");
    assert.equal(e["epoch-error"].hidden, false);
    e.live.click();
    assert.equal(e["mode-label"].textContent, "LIVE");
    assert.equal(e["epoch-error"].hidden, true);
});

test("Surface longitude control updates mean and true times and validates range", () => {
    const h = harness();
    const e = h.elements;
    h.change("location", "-133.8");
    assert.equal(e.longitude.value, "-133.8");
    assert.notEqual(e.lmst.textContent, e.mtc.textContent);
    h.change("longitude", "181", "input");
    assert.equal(e["longitude-error"].hidden, false);
    h.change("longitude", "0", "input");
    assert.equal(e["longitude-error"].hidden, true);
    assert.equal(e.lmst.textContent, e.mtc.textContent);
});

test("Opposition exploration jumps to the estimated event", () => {
    const { elements: e } = harness();
    e["jump-opposition"].click();
    assert.match(e["utc-label"].textContent, /2027-02-19/);
    assert.equal(e["opposition-count"].textContent, "0.0");
    assert.equal(e["mode-label"].textContent, "SIMULATION");
});

test("Exports contain seven matching UTC rows and explicit units", async () => {
    const h = harness();
    h.elements["export-csv"].click();
    h.elements["export-json"].click();
    assert.equal(h.downloads.length, 2);
    assert.equal(h.downloads[0].filename, "areon-ephemeris-2026-12-25.csv");
    const csv = await h.downloads[0].blob.text();
    assert.equal(csv.trim().split("\r\n").length, 8);
    assert.match(csv, /distance_au,diameter_arcsec,illumination_percent/);
    const json = JSON.parse(await h.downloads[1].blob.text());
    assert.equal(json.outlook.length, 7);
    assert.equal(json.outlook[0].epoch_utc, "2026-12-25T06:00:00.000Z");
    assert.equal(json.outlook[6].epoch_utc, "2026-12-31T06:00:00.000Z");
});

test("All local document assets exist", () => {
    const assets = [...html.matchAll(/\b(?:src|href)="(assets\/[^"]+)"/g)];
    for (const [, asset] of assets) {
        assert.ok(fs.statSync(path.join(root, asset)).size > 0, asset);
    }
});
