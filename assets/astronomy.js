/*
 * Areon — Martian Observatory
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Mars time: NASA GISS Mars24 (Allison & McEwen, updated equations).
 * Orbits: JPL SSD, approximate Keplerian elements, Table 1 (1800–2050).
 * See SCIENCE.md for limitations, references and units.
 */
(function (root) {
    "use strict";

    const DAY_MS = 86400000;
    const AU_KM = 149597870.7;
    const LIGHT_KM_S = 299792.458;
    const MARS_RADIUS_KM = 3389.5;
    const SOL_DAYS = 1.0274912517;
    const DEG = Math.PI / 180;

    // The Earth row is the Earth–Moon barycentre, not Earth's exact centre.
    // Order: a [AU], e, i, L, longitude of perihelion, ascending node [deg].
    const ORBITS = {
        earth: {
            base: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
            rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]
        },
        mars: {
            base: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
            rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]
        }
    };

    // Effective UTC midnight and TAI–UTC seconds.
    // No leap seconds after 2017 are assumed by this release.
    const LEAPS = [
        [1972,1,1,10], [1972,7,1,11], [1973,1,1,12],
        [1974,1,1,13], [1975,1,1,14], [1976,1,1,15],
        [1977,1,1,16], [1978,1,1,17], [1979,1,1,18],
        [1980,1,1,19], [1981,7,1,20], [1982,7,1,21],
        [1983,7,1,22], [1985,7,1,23], [1988,1,1,24],
        [1990,1,1,25], [1991,1,1,26], [1992,7,1,27],
        [1993,7,1,28], [1994,7,1,29], [1996,1,1,30],
        [1997,7,1,31], [1999,1,1,32], [2006,1,1,33],
        [2009,1,1,34], [2012,7,1,35], [2015,7,1,36],
        [2017,1,1,37]
    ].map(([year, month, day, offset]) => ({
        epoch: Date.UTC(year, month - 1, day), offset
    }));

    const PERTURBERS = [
        [0.0071, 2.2353, 49.409],
        [0.0057, 2.7543, 168.173],
        [0.0039, 1.1177, 191.837],
        [0.0037, 15.7866, 21.736],
        [0.0021, 2.1354, 15.704],
        [0.0020, 2.4694, 95.528],
        [0.0018, 32.8493, 49.095]
    ];

    function mod(value, divisor) {
        return ((value % divisor) + divisor) % divisor;
    }

    function clamp(value, minimum, maximum) {
        return Math.max(minimum, Math.min(maximum, value));
    }

    function sin(degrees) {
        return Math.sin(degrees * DEG);
    }

    function cos(degrees) {
        return Math.cos(degrees * DEG);
    }

    function ttOffset(ms) {
        if (!Number.isFinite(ms) || ms < LEAPS[0].epoch) {
            throw new RangeError("Areon supports dates from 1972 onward.");
        }
        let offset = 10;
        for (const leap of LEAPS) {
            if (ms < leap.epoch) break;
            offset = leap.offset;
        }
        return offset + 32.184;
    }

    function julianTT(ms) {
        return 2440587.5 + ms / DAY_MS + ttOffset(ms) / 86400;
    }

    function marsTime(ms, longitudeEast = 0) {
        if (!Number.isFinite(longitudeEast) || Math.abs(longitudeEast) > 180) {
            throw new RangeError("Longitude must be between −180 and +180 degrees east.");
        }
        const jd = julianTT(ms);
        const days = jd - 2451545;
        const anomaly = mod(19.3871 + 0.52402073 * days, 360);
        const fictitiousSun = mod(270.3871 + 0.524038496 * days, 360);
        const perturbation = PERTURBERS.reduce((sum, [a, period, phi]) => {
            return sum + a * cos(0.985626 * days / period + phi);
        }, 0);
        const equationOfCenter =
            (10.691 + 3e-7 * days) * sin(anomaly) +
            0.623 * sin(2 * anomaly) +
            0.050 * sin(3 * anomaly) +
            0.005 * sin(4 * anomaly) +
            0.0005 * sin(5 * anomaly) + perturbation;

        const ls = mod(fictitiousSun + equationOfCenter, 360);
        const equationOfTime = (
            2.861 * sin(2 * ls) - 0.071 * sin(4 * ls) +
            0.002 * sin(6 * ls) - equationOfCenter
        ) / 15;

        const msd = (jd - 2451549.5) / SOL_DAYS + 44796 - 0.0009626;
        const mtc = mod(msd, 1) * 24;
        const lmst = mod(mtc + longitudeEast / 15, 24);
        const ltst = mod(lmst + equationOfTime, 24);
        const seasonIndex = Math.floor(ls / 90);

        return {
            msd, mtc, lmst, ltst, ls, equationOfTime,
            northSeason: ["Spring", "Summer", "Autumn", "Winter"][seasonIndex],
            southSeason: ["Autumn", "Winter", "Spring", "Summer"][seasonIndex],
            subsolarLatitude: Math.asin(0.42565 * sin(ls)) / DEG + 0.25 * sin(ls),
            seasonProgress: mod(ls, 90) / 90
        };
    }

    function elements(body, ms) {
        if (!Object.hasOwn(ORBITS, body)) throw new RangeError("Unknown planet");
        const centuries = (julianTT(ms) - 2451545) / 36525;
        const { base, rate } = ORBITS[body];
        const [a, e, i, l, peri, node] = base.map((value, index) => {
            return value + rate[index] * centuries;
        });
        return { a, e, i, l, peri, node };
    }

    function solveKepler(meanAnomaly, eccentricity) {
        // Newton-Raphson, all angular quantities in radians.
        let eccentricAnomaly = meanAnomaly + eccentricity * Math.sin(meanAnomaly);
        for (let iteration = 0; iteration < 20; iteration++) {
            const delta = (
                eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly
            ) / (1 - eccentricity * Math.cos(eccentricAnomaly));
            eccentricAnomaly -= delta;
            if (Math.abs(delta) < 1e-12) return eccentricAnomaly;
        }
        throw new Error("Kepler solver failed to converge");
    }

    function orbitalPoint(el, eccentricAnomaly) {
        const x = el.a * (Math.cos(eccentricAnomaly) - el.e);
        const y = el.a * Math.sqrt(1 - el.e ** 2) * Math.sin(eccentricAnomaly);
        const argument = el.peri - el.node;
        // Rotate orbital-plane coordinates into the J2000 ecliptic frame.
        const u = cos(argument) * x - sin(argument) * y;
        const v = sin(argument) * x + cos(argument) * y;
        return {
            x: cos(el.node) * u - sin(el.node) * cos(el.i) * v,
            y: sin(el.node) * u + cos(el.node) * cos(el.i) * v,
            z: sin(el.i) * v
        };
    }

    function position(body, ms) {
        const el = elements(body, ms);
        const meanAnomaly = (mod(el.l - el.peri + 180, 360) - 180) * DEG;
        return orbitalPoint(el, solveKepler(meanAnomaly, el.e));
    }

    function orbitPath(body, ms, samples = 240) {
        const el = elements(body, ms);
        return Array.from({ length: samples + 1 }, (_, index) => {
            return orbitalPoint(el, 2 * Math.PI * index / samples);
        });
    }

    function subtract(a, b) {
        return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
    }

    function norm(v) {
        return Math.hypot(v.x, v.y, v.z);
    }

    function angle(a, b) {
        const dot = a.x * b.x + a.y * b.y + a.z * b.z;
        return Math.acos(clamp(dot / (norm(a) * norm(b)), -1, 1)) / DEG;
    }

    function geometry(ms) {
        const earth = position("earth", ms);
        const mars = position("mars", ms);
        const sun = { x: 0, y: 0, z: 0 };
        const distanceAU = norm(subtract(mars, earth));
        const distanceKM = distanceAU * AU_KM;
        const phaseAngle = angle(subtract(sun, mars), subtract(earth, mars));
        const elongation = angle(subtract(sun, earth), subtract(mars, earth));
        return {
            earth, mars, distanceAU, distanceKM,
            marsSunAU: norm(mars),
            phaseAngle, illumination: (1 + cos(phaseAngle)) * 50,
            elongation,
            diameterArcsec: 2 * Math.asin(MARS_RADIUS_KM / distanceKM) / DEG * 3600,
            lightMinutes: distanceKM / LIGHT_KM_S / 60
        };
    }

    function oppositionOffset(ms) {
        const earth = position("earth", ms);
        const mars = position("mars", ms);
        const geocentric = subtract(mars, earth);
        const longitude = Math.atan2(geocentric.y, geocentric.x);
        const antiSolar = Math.atan2(earth.y, earth.x);
        return mod((longitude - antiSolar) / DEG + 180, 360) - 180;
    }

    function nextOpposition(ms) {
        // Seek equality of projected longitudes; ignore the wrap at conjunction.
        // Scan one day at a time, then bisect the valid zero crossing to <1 min.
        let left = ms;
        let before = oppositionOffset(left);
        if (Math.abs(before) < 1e-10) return left;
        for (let day = 1; day <= 900; day++) {
            const right = ms + day * DAY_MS;
            const after = oppositionOffset(right);
            if (before * after <= 0 && Math.abs(before - after) < 180) {
                let lo = left;
                let hi = right;
                let loValue = before;
                while (hi - lo > 60000) {
                    const mid = (lo + hi) / 2;
                    const value = oppositionOffset(mid);
                    if (loValue * value <= 0) {
                        hi = mid;
                    } else {
                        lo = mid;
                        loValue = value;
                    }
                }
                return (lo + hi) / 2;
            }
            left = right;
            before = after;
        }
        return null;
    }

    function clock(hours) {
        const seconds = mod(Math.round(hours * 3600), 86400);
        const fields = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
        return fields.map(value => String(value).padStart(2, "0")).join(":");
    }

    const api = Object.freeze({
        DAY_MS, AU_KM, SOL_DAYS, MARS_RADIUS_KM, ttOffset, julianTT,
        marsTime, geometry, position, orbitPath, nextOpposition,
        oppositionOffset, solveKepler, clock, mod
    });

    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.AreonAstronomy = api;
}(typeof globalThis !== "undefined" ? globalThis : this));
