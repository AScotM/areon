/*
 * Areon dashboard | SPDX-License-Identifier: GPL-3.0-or-later
 * The scientific engine lives in astronomy.js, independently of the DOM.
 */
(function () {
    "use strict";

    const astronomy = window.AreonAstronomy;
    const day = astronomy.DAY_MS;
    const minEpoch = Date.UTC(1972, 0, 1);
    const maxEpoch = Date.UTC(2047, 11, 31, 23, 59, 59);
    const state = {
        live: true,
        epoch: Date.now(),
        longitude: 0,
        lastGeometryMinute: null,
        opposition: null,
        oppositionDay: null,
        outlook: []
    };

    const palette = {
        grid: "#382c2a",
        soft: "#776050",
        muted: "#b6a49a",
        text: "#f0e5db",
        sun: "#f1c394",
        earth: "#77a6ba",
        mars: "#db9b74"
    };

    const $ = (id) => document.getElementById(id);
    const put = (id, value) => { $(id).textContent = value; };
    const number = (value, digits = 2) => value.toLocaleString("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
    });

    function utcDate(ms) {
        return new Date(ms).toISOString().slice(0, 10);
    }

    function utcMinute(ms) {
        return new Date(ms).toISOString().slice(0, 16).replace("T", " ");
    }

    function parseEpoch(value) {
        // datetime-local is deliberately interpreted as UTC, not the browser zone.
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN;
        const ms = Date.parse(value + ":00Z");
        if (!Number.isFinite(ms)) return NaN;
        if (new Date(ms).toISOString().slice(0, 16) !== value) return NaN;
        return ms;
    }

    function setEpoch(ms) {
        if (!Number.isFinite(ms) || ms < minEpoch || ms > maxEpoch) {
            $("epoch-error").hidden = false;
            put("epoch-error", "Select a UTC epoch between 1972-01-01 and 2047-12-31.");
            return false;
        }
        $("epoch-error").hidden = true;
        state.epoch = ms;
        state.live = false;
        state.lastGeometryMinute = null;
        state.oppositionDay = null;
        render();
        return true;
    }

    function returnLive() {
        const now = Date.now();
        if (now < minEpoch || now > maxEpoch) {
            setEpoch(now);
            return;
        }
        $("epoch-error").hidden = true;
        state.live = true;
        state.epoch = now;
        state.lastGeometryMinute = null;
        state.oppositionDay = null;
        render();
    }

    function circle(ctx, x, y, radius, fill) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
    }

    function label(ctx, text, x, y, color, size = 14, align = "left") {
        ctx.font = "500 " + size + "px system-ui, sans-serif";
        ctx.textAlign = align;
        ctx.textBaseline = "middle";
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
    }

    function drawOrbit(geometry, ms) {
        const canvas = $("orbit-canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const { width, height } = canvas;
        const cx = width / 2;
        const cy = height / 2;
        const scale = Math.min(width, height) * 0.445 / 1.7;
        const project = (point) => ({ x: cx + point.x * scale, y: cy - point.y * scale });
        ctx.clearRect(0, 0, width, height);

        // Circular reference grid in astronomical units.
        ctx.lineWidth = 1;
        ctx.strokeStyle = palette.grid;
        for (const distance of [0.5, 1, 1.5]) {
            ctx.beginPath();
            ctx.arc(cx, cy, distance * scale, 0, 2 * Math.PI);
            ctx.stroke();
        }

        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(cx - 1.76 * scale, cy);
        ctx.lineTo(cx + 1.76 * scale, cy);
        ctx.moveTo(cx, cy - 1.76 * scale);
        ctx.lineTo(cx, cy + 1.76 * scale);
        ctx.stroke();
        ctx.setLineDash([]);

        function drawPath(body, color) {
            const path = astronomy.orbitPath(body, ms).map(project);
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            path.forEach((point, index) => {
                if (index === 0) ctx.moveTo(point.x, point.y);
                else ctx.lineTo(point.x, point.y);
            });
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        drawPath("mars", palette.mars);
        drawPath("earth", palette.earth);

        const earth = project(geometry.earth);
        const mars = project(geometry.mars);
        ctx.strokeStyle = palette.sun;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(earth.x, earth.y);
        ctx.lineTo(mars.x, mars.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const sunGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32);
        sunGlow.addColorStop(0, "#f1c394a0");
        sunGlow.addColorStop(1, "#f1c39400");
        circle(ctx, cx, cy, 32, sunGlow);
        circle(ctx, cx, cy, 8, palette.sun);
        circle(ctx, earth.x, earth.y, 7, palette.earth);
        circle(ctx, mars.x, mars.y, 8, palette.mars);

        function planetLabel(name, point, color) {
            // Place labels facing outwards; keep them inside the drawing.
            const right = point.x > cx;
            const y = point.y + (point.y > cy ? 18 : -18);
            label(ctx, name, point.x + (right ? 13 : -13), y, color, 15, right ? "left" : "right");
        }
        planetLabel("Earth", earth, palette.earth);
        planetLabel("Mars", mars, palette.mars);
        label(ctx, "Sun", cx + 12, cy + 15, palette.sun, 12);
        // Honest scale bar: planet markers themselves are exaggerated.
        const barX = 25;
        const barY = height - 23;
        ctx.strokeStyle = palette.muted;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(barX, barY);
        ctx.lineTo(barX + scale / 2, barY);
        ctx.moveTo(barX, barY - 5);
        ctx.lineTo(barX, barY + 5);
        ctx.moveTo(barX + scale / 2, barY - 5);
        ctx.lineTo(barX + scale / 2, barY + 5);
        ctx.stroke();
        label(ctx, "0.5 AU", barX + scale / 4, barY - 15, palette.muted, 12, "center");
        label(ctx, "J2000 · +X →", width - 18, barY, palette.muted, 12, "right");
    }

    function drawSeason(time) {
        const canvas = $("season-canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const { width, height } = canvas;
        const cx = width / 2;
        const cy = height / 2;
        const radius = 111;
        const rad = angle => (angle - 90) * Math.PI / 180;
        ctx.clearRect(0, 0, width, height);

        const colors = ["#9eac89", "#d4aa6b", "#bb7656", "#7d9bb5"];
        const names = ["Spring", "Summer", "Autumn", "Winter"];
        for (let index = 0; index < 4; index++) {
            ctx.beginPath();
            ctx.arc(cx, cy, radius, rad(index * 90 + 2), rad((index + 1) * 90 - 2));
            ctx.lineWidth = 17;
            ctx.globalAlpha = Math.floor(time.ls / 90) === index ? 1 : .53;
            ctx.strokeStyle = colors[index];
            ctx.stroke();
            ctx.globalAlpha = 1;
            const theta = rad(index * 90 + 45);
            const distance = radius + 24;
            label(ctx, names[index], cx + Math.cos(theta) * distance, cy + Math.sin(theta) * distance,
                colors[index], 13, "center");
        }

        for (let tick = 0; tick < 360; tick += 15) {
            const theta = rad(tick);
            const r = radius - 16;
            const start = r - (tick % 90 === 0 ? 8 : 3);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(theta) * start, cy + Math.sin(theta) * start);
            ctx.lineTo(cx + Math.cos(theta) * r, cy + Math.sin(theta) * r);
            ctx.lineWidth = 1;
            ctx.strokeStyle = palette.soft;
            ctx.stroke();
        }

        const theta = rad(time.ls);
        circle(ctx, cx + Math.cos(theta) * radius, cy + Math.sin(theta) * radius, 10, palette.text);
        label(ctx, number(time.ls, 1) + "°", cx, cy - 6, palette.sun, 39, "center");
        label(ctx, "SOLAR LONGITUDE", cx, cy + 25, palette.muted, 12, "center");

        const degrees = [
            [0, cx, cy - radius - 32],
            [90, cx + radius + 26, cy],
            [180, cx, cy + radius + 32],
            [270, cx - radius - 26, cy]
        ];
        for (const [deg, x, y] of degrees) label(ctx, deg + "°", x, y, palette.muted, 13, "center");
    }

    function updateClock() {
        const time = astronomy.marsTime(state.epoch, state.longitude);
        put("mtc", astronomy.clock(time.mtc));
        put("msd", number(time.msd, 3));
        put("ls", number(time.ls, 2) + "°");
        put("north-season", time.northSeason);
        put("utc-label", utcMinute(state.epoch) + " UTC");
        put("lmst", astronomy.clock(time.lmst));
        put("ltst", astronomy.clock(time.ltst));
        put("mode-label", state.live ? "LIVE" : "SIMULATION");
        $("mode-label").classList.toggle("fixed", !state.live);
        put("epoch-status", state.live ? "Following your system clock in UTC." : "Fixed epoch · live clock paused.");
        if (document.activeElement !== $("epoch")) {
            $("epoch").value = new Date(state.epoch).toISOString().slice(0, 16);
        }
        $("previous-day").disabled = state.epoch - day < minEpoch;
        $("next-day").disabled = state.epoch + day > maxEpoch;
        return time;
    }

    function updateOpposition() {
        const thisDay = Math.floor(state.epoch / day);
        if (state.oppositionDay !== thisDay || state.opposition === null ||
            state.epoch > state.opposition + 60_000) {
            state.opposition = astronomy.nextOpposition(state.epoch);
            state.oppositionDay = thisDay;
        }

        if (state.opposition === null) {
            put("opposition-date", "No event in search window");
            put("opposition-count", "—");
            $("jump-opposition").disabled = true;
            return;
        }

        put("opposition-date", utcDate(state.opposition) + " UTC");
        put("opposition-count", number(Math.max(0, (state.opposition - state.epoch) / day), 1));
        $("jump-opposition").disabled = state.opposition > maxEpoch;
    }

    function prepareOutlook() {
        state.outlook = Array.from({ length: 7 }, (_, index) => {
            const ms = state.epoch + index * day;
            const g = astronomy.geometry(ms);
            const t = astronomy.marsTime(ms);
            return {
                epoch_utc: new Date(ms).toISOString(),
                distance_au: Number(g.distanceAU.toFixed(5)),
                diameter_arcsec: Number(g.diameterArcsec.toFixed(3)),
                illumination_percent: Number(g.illumination.toFixed(3)),
                solar_longitude_deg: Number(t.ls.toFixed(3)),
                mtc: astronomy.clock(t.mtc)
            };
        });

        const fragment = document.createDocumentFragment();
        for (const item of state.outlook) {
            const row = document.createElement("tr");
            const fields = [
                item.epoch_utc.slice(0, 10),
                number(item.distance_au, 4),
                number(item.diameter_arcsec, 2),
                number(item.illumination_percent, 2),
                number(item.solar_longitude_deg, 2),
                item.mtc
            ];
            fields.forEach((field, index) => {
                const cell = document.createElement(index === 0 ? "th" : "td");
                if (index === 0) cell.scope = "row";
                cell.textContent = field;
                row.append(cell);
            });
            fragment.append(row);
        }
        $("outlook-rows").replaceChildren(fragment);
    }

    function updateGeometry(time) {
        const g = astronomy.geometry(state.epoch);
        put("distance", number(g.distanceKM / 1e6, 1) + " M km");
        put("distance-au", number(g.distanceAU, 4) + " AU");
        put("diameter", number(g.diameterArcsec, 2) + "″");
        put("illumination", number(g.illumination, 1) + "%");
        put("phase-angle", "Phase angle " + number(g.phaseAngle, 1) + "°");
        put("light-time", number(g.lightMinutes, 2) + " min");
        put("sun-distance", number(g.marsSunAU, 4) + " AU");
        put("elongation", number(g.elongation, 1) + "°");

        const future = astronomy.geometry(state.epoch + day);
        const dailyDelta = (future.distanceKM - g.distanceKM) / 1000;
        put("trend", (dailyDelta < 0 ? "−" : "+") + number(Math.abs(dailyDelta), 0) + "k km/d");

        put("season-north", time.northSeason);
        put("season-south", time.southSeason);
        put("subsolar", number(Math.abs(time.subsolarLatitude), 2) + "° " + (time.subsolarLatitude >= 0 ? "N" : "S"));
        drawOrbit(g, state.epoch);
        drawSeason(time);
        updateOpposition();
        prepareOutlook();
    }

    function render() {
        const time = updateClock();
        const minute = Math.floor(state.epoch / 60000);

        if (minute !== state.lastGeometryMinute) {
            updateGeometry(time);
            state.lastGeometryMinute = minute;
        }
    }

    function download(filename, type, content) {
        const url = URL.createObjectURL(new Blob([content], { type }));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function exportCSV() {
        if (!state.outlook.length) return;
        const columns = Object.keys(state.outlook[0]);
        const csv = [
            columns.join(","),
            ...state.outlook.map(row => columns.map(column => row[column]).join(","))
        ].join("\r\n") + "\r\n";
        download("areon-ephemeris-" + utcDate(state.epoch) + ".csv", "text/csv;charset=utf-8", csv);
    }

    function exportJSON() {
        const payload = {
            observatory: "Areon",
            version: "1.0.0",
            model: "Mars24 solar time; JPL Table 1 approximate geometric orbits",
            observation_epoch_utc: state.outlook[0]?.epoch_utc,
            epoch_mode: state.live ? "live" : "simulation",
            outlook: state.outlook
        };
        download("areon-ephemeris-" + utcDate(state.epoch) + ".json", "application/json",
            JSON.stringify(payload, null, 2) + "\n");
    }

    $("epoch").addEventListener("change", event => setEpoch(parseEpoch(event.target.value)));
    $("previous-day").addEventListener("click", () => setEpoch(state.epoch - day));
    $("next-day").addEventListener("click", () => setEpoch(state.epoch + day));
    $("live").addEventListener("click", returnLive);
    $("jump-opposition").addEventListener("click", () => {
        if (state.opposition !== null) setEpoch(Math.floor(state.opposition / 60000) * 60000);
    });
    $("longitude").addEventListener("input", event => {
        const longitude = event.target.valueAsNumber;
        const valid = Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
        $("longitude-error").hidden = valid;
        event.target.setAttribute("aria-invalid", String(!valid));
        if (valid) {
            state.longitude = longitude;
            $("location").value = "custom";
            updateClock();
        }
    });
    $("location").addEventListener("change", event => {
        if (event.target.value === "custom") {
            $("longitude").focus();
            return;
        }
        state.longitude = Number(event.target.value);
        $("longitude").value = String(state.longitude);
        $("longitude").setAttribute("aria-invalid", "false");
        $("longitude-error").hidden = true;
        updateClock();
    });
    $("export-csv").addEventListener("click", exportCSV);
    $("export-json").addEventListener("click", exportJSON);

    // Protect the demonstration's declared epoch window if the host clock is invalid.
    if (state.epoch < minEpoch || state.epoch > maxEpoch) {
        state.live = false;
        state.epoch = maxEpoch;
        $("epoch-error").hidden = false;
        put("epoch-error", "System date lies outside the supported range. Select a historical epoch.");
    }

    render();
    setInterval(() => {
        if (!state.live) return;
        const now = Date.now();
        if (now <= maxEpoch && now >= minEpoch) {
            state.epoch = now;
            render();
        }
    }, 1000);
}());
