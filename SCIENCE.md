# Scientific model, references and attribution

## 1. Mars solar time

The model in `assets/astronomy.js` independently implements the equations
documented in the NASA Goddard Institute for Space Studies **Mars24 Sunclock**
algorithm, as updated on 2025-01-07. It follows Allison (1997) and Allison &
McEwen (2000).

- Unix milliseconds are converted to Julian Date in UTC.
- The effective table of TAI–UTC offsets from 1972-01-01 through 2017-01-01
  converts UTC to Terrestrial Time (TT). TT = TAI + 32.184 seconds.
- Mean anomaly, fictitious mean Sun, periodic perturbations and the
  equation of centre yield areocentric solar longitude, Ls.
- Mars Sol Date uses the Mars24 reference origin and mean sol length
  (1.0274912517 Earth days). The fractional sol gives MTC at Airy-0.
- Mean local solar time adds east-positive longitude divided by 15 degrees
  per Martian hour. True local solar time additionally applies the
  equation of time. All clocks wrap over 24 Martian hours.

The supported UI epoch is 1972–2047; the orbit search and outlook remain within
2050. Future leap seconds are not predicted. If additional leap seconds are
announced, update LEAPS in astronomy.js. Leap seconds themselves are not
represented by standard JavaScript Date objects.

Season names use the northern hemisphere Ls intervals [0°,90°), [90°,180°),
[180°,270°), [270°,360°). The southern hemisphere has the opposite season.
The season dial is angular, not a calendar of equally long seasons.

Reference:
- NASA GISS, [Mars24 algorithm and worked examples](https://www.giss.nasa.gov/tools/mars24/help/algorithm.html).
- NASA GISS, [Mars solar time technical notes](https://www.giss.nasa.gov/tools/mars24/help/notes.html).

## 2. Approximate orbital geometry

JPL Solar System Dynamics publishes approximate Keplerian elements and their
rates (Table 1, 1800–2050), referenced to the J2000 mean ecliptic and equinox.
Areon evaluates the elements at the selected TT epoch and solves Kepler's
equation in radians by Newton–Raphson iteration. TT is used as an approximation
to TDB for this model.

For each body, the eccentric anomaly and orbital radius determine the point in
its orbital plane; rotations by the argument of perihelion, inclination and
ascending-node longitude yield a three-dimensional heliocentric vector.

- **Earth–Mars distance:** Euclidean separation of the two vectors, with Earth
  represented by the Earth–Moon barycentre.
- **Phase angle:** angle at Mars between the directions to Earth and the Sun.
  Illuminated percentage of the apparent disk = 50 × (1 + cos(phase angle)).
- **Solar elongation:** angle at Earth between Mars and the Sun.
- **Angular diameter:** 2 × asin(3389.5 km / distance), in arcseconds.
- **Light time:** distance / 299792.458 km/s, converted to minutes.
- **Orbital plot:** projection onto the J2000 ecliptic XY plane. The paths
  share an astronomical-unit scale; the planet symbols are enlarged for clarity.
- **Opposition:** zero crossing of signed longitude(Mars as viewed from Earth)
  minus anti-solar longitude. A daily search rejects the ±180° wrap at
  conjunction, then bisects to an interval under one minute. This numerical
  convergence is not an observational accuracy claim. The UI displays only
  the estimated UTC date. Closest approach is a separate geometric event.

These quantities are instantaneous, geometric estimates. No light-time
correction of apparent positions, observer parallax, topocentric location,
aberration, gravitational deflection, atmospheric refraction, or numerical
integration of planetary perturbations is applied. The model is not suitable
for mission planning, telescope pointing, or precise event timing.

Reference:
- JPL SSD, [Approximate positions of the planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html).
- NASA Science, [Mars facts](https://science.nasa.gov/mars/facts/).

## 3. Ephemeris and interface conventions

The date input is interpreted as UTC even when the browser's locale differs.
The live clock uses the browser's system time; geometry and the seven-day
outlook refresh once per Earth minute. Switching to a selected epoch pauses live
updates. Seven rows begin at the selected instant and are separated by exactly
24 Earth hours, not Martian sols.

The interface displays rounded values. CSV and JSON use the underlying
calculated values (rounded to a few additional decimal places) with UTC epochs
and explicit units in column names.

The hero globe is **archival**, not rotated or phase-rendered to match the
selected instant. No fabricated real-time surface information is implied.
Photos are stored locally; NASA source links are optional outbound links.

## 4. Image credits

Each image is an archival mission product from NASA's Photojournal. Individual
images retain their own attribution and media usage conditions; they are not
covered by the application's software license.

| Local image | Source product | Credit |
|---|---|---|
| globe.jpg | [PIA00407, Global Color Views of Mars](https://science.nasa.gov/photojournal/global-color-views-of-mars/) | NASA/JPL/USGS |
| olympus.jpg | [PIA01476, Olympus Mons 1998 (Color)](https://science.nasa.gov/photojournal/olympus-mons-1998-color/) | NASA/JPL/Malin Space Science Systems |
| valles.jpg | [PIA00422, Valles Marineris](https://science.nasa.gov/photojournal/valles-marineris/) | NASA/JPL/USGS |
| polar.jpg | [PIA02800, The Martian North Polar Cap in Summer](https://science.nasa.gov/photojournal/the-martian-north-polar-cap-in-summer/) | NASA/JPL/MSSS |

NASA media usage: <https://www.nasa.gov/nasa-brand-center/images-and-media/>.
JPL image policy: <https://www.jpl.nasa.gov/jpl-image-use-policy/>.

No NASA logos, official affiliation or endorsement are implied.

## 5. Frontend dependency

Bootstrap 5.3.8 CSS, redistributed unminified with its separate MIT license.
Project: <https://getbootstrap.com/>.
