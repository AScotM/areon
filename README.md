# Areon — Martian Observatory

**Version:** 1.0.0  
**Application license:** GNU General Public License v3.0 or later  
**Target:** Fedora Workstation / Server, Apache httpd, PHP 8.x, modern Firefox or Chromium

Areon is an independent, self-contained planetary observatory focused on the
motions and solar time of Mars. All astronomical calculations run locally in
the browser. It requires no API key, service account, database, JavaScript
build system, Composer, external CDN, or internet connection at runtime.

## Features

- Live Mars Coordinated Time (MTC), Mars Sol Date and UTC epoch.
- Date simulation from 1972 through 2047, with one-day stepping and live reset.
- Areocentric solar longitude (Ls), northern and southern seasons, and subsolar latitude.
- Local mean and true solar times at an adjustable east-positive longitude.
- Three-dimensional geometric Earth–Mars distance, approximate apparent angular
  diameter, disk illumination, solar elongation and one-way signal propagation time.
- Canvas-based heliocentric orbital projection and seasonal instrument.
- Next geometric opposition search and date-exploration control.
- Seven-day outlook with CSV and JSON export.
- Self-contained Bootstrap 5 interface with an archival NASA surface atlas.

## Run locally

Unpack the release, then:

```bash
cd areon-1.0.0
php -S 127.0.0.1:8080
```

Open <http://127.0.0.1:8080/index.php> in Firefox. For a static preview, open
`index.html` directly or use a local static web server; both entry points share
the same application. PHP is only responsible for serving the document with
security headers. There is no PHP-side astronomy or external dependency.

## Deployment on Fedora

If Apache and PHP are not already installed:

```bash
sudo dnf install httpd php php-fpm
sudo systemctl enable --now httpd php-fpm
```

From the extracted release directory:

```bash
sudo install -d /var/www/html/areon
sudo cp -a index.php index.html assets SCIENCE.md LICENSE /var/www/html/areon/
sudo restorecon -RF /var/www/html/areon
```

Open <http://localhost/areon/index.php>. Use the explicit PHP entry point
to receive the security headers; on an Apache configuration that prioritizes
`index.html`, the static entry point remains functional. Configure TLS and
network access separately according to your existing Apache configuration.

Locally bundled Bootstrap is used for layout and form controls; no Bootstrap
JavaScript is required.

## Project structure

```text
areon-1.0.0/
├── index.php                 # PHP entry and security headers
├── index.html                # Complete readable interface
├── assets/
│   ├── astronomy.js          # Independent astronomical model
│   ├── dashboard.js          # UI, canvas, date controls and export
│   ├── areon.css             # Original responsive copper/obsidian theme
│   ├── bootstrap.css         # Bootstrap 5.3.8, unminified
│   ├── BOOTSTRAP-LICENSE     # MIT license
│   ├── globe.jpg             # Viking Orbiter global mosaic
│   ├── olympus.jpg           # Olympus Mons
│   ├── valles.jpg            # Valles Marineris
│   └── polar.jpg             # North polar cap
├── tests/
│   ├── astronomy.test.js    # Native Node.js regression tests
│   └── dashboard.test.js    # Simulated DOM integration tests
├── SCIENCE.md               # Models, conventions, references, image credits
├── Makefile
└── LICENSE
```

The two JavaScript files are intentionally split into a pure computational
module and a browser UI layer. No transpilation is necessary.

## Tests

Use Node.js 20 or newer to run the dependency-free scientific regression suite:

```bash
node --test tests/*.test.js
```

Or run `make test`. The suite covers the published NASA Mars24 examples,
leap-second handling, clock wrapping, longitude conversion, Kepler's equation,
orbit path geometry, physical bounds and opposition searches. A second suite
checks dashboard controls, DOM wiring, local assets, and export behavior using
a simulated DOM. It does not substitute for visual browser testing.

If PHP is available, check the entry point with `php -l index.php`.

## Scientific scope

The display is **an approximate educational ephemeris**, not a precision
navigation tool, sky-position calculator, live telescope feed or spacecraft
telemetry dashboard. See [SCIENCE.md](SCIENCE.md) for all assumptions,
the source equations, and the third-party media credits. An accurate system
clock is important for live mode.

## Licensing

Areon's original code and documentation are GPL-3.0-or-later. Bootstrap is
redistributed under its separate MIT license. NASA/JPL mission photographs are
separately attributed, not relicensed under GPL, and remain subject to their
respective media usage policies. No NASA endorsement is claimed.

