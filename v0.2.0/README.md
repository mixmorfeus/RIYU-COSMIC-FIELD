# RIYU COSMIC FIELD — v0.2.0 Observatory Upgrade

Independent experimental observatory by RIYU STUDIO / REP LAB.

## Run
A static ES-module app; no private server, API key or backend required. Run
`python3 -m http.server 8765` and open http://localhost:8765/ (not file://).
GitHub Pages can serve it from a branch or subdirectory.

## Observation domains
- **Earth:** USGS Boulder X magnetic component (2025-01-01 archive, IAGA2002);
  EarthScope IU.LCO.00.BHZ (2018-11-01 20:12:12–20:35:33 UTC archive, GeoCSV).
  Seismic amplitudes are uncalibrated digital counts. EarthScope archive queries
  are manual, never polled. Schumann resonance archive is a reference only;
  the raw-file adapter is not yet implemented.
- **Sun:** NOAA SWPC RTSW minute magnetic and solar wind observations, optionally
  refreshed every 60 s. Data can be delayed.
- **Deep space:** Voyager PWS archive (one direct published Jupiter-encounter
  MP3 preset, 1979-03-05); pulsar archive and Radio JOVE reference. Direct
  remote media requires CORS and may fail. Playback is not a live transmission.
- Local audio or original NOAA JSON remains available in every domain.

The control-room layout places acquisition and provenance on the left,
astronomical context and the measured phase field in the center, plots on
the right, and analysis/audio/event log in the instrument deck.
Three original RIYU-generated illustrations are bundled as local WebP assets
(Earth, Sun, deep space). They are decorative context, not observations,
live images or positions. Official reference links are provided separately.
The original RIYU PNG marks remain unchanged. Michroma uses a system fallback
when the remote font is unavailable.

## Mathematical method
One deterministic pipeline: delay pairs x(t), x(t−τ), histogram density,
WebGL rendering. No noise, shapes or oscillators are injected. Pearson r
is computed on the delayed pairs themselves. A monotonic power-law contrast
replaces saturating exponential gain. It cannot improve instrument sensitivity.
Scale is centered, ±4 AC RMS or an explicitly fixed physical extent.
FFT radix-2 Float64, mean removal, Hann window and coherent-gain correction;
64–32768 real samples, no padding. Bin width Fs/N. A small FFT has coarse
resolution. Amplitudes in the spectrum and waterfall are relative to each
window's own peak; these displays do **not** compare absolute amplitude
across windows. No DC bin is used in the displayed spectrum. History retains
up to 120 actual analysis windows, not a persistent archive.
NOAA retains all separate continuous segments of the latest active spacecraft
within the last day; the latest segment is the default. Select an earlier
segment when needed. Invalid, other/duplicate/out-of-day rows and samples outside
the selected segment are reported separately. Gaps are never interpolated for
analysis; no cross-gap pairs or FFT. GeoCSV and IAGA adapters likewise split gaps.
Sonification is explicit and uses normalization and linear interpolation to
8 kHz at a playback rate of at least 200 original samples/s; the signal
analysis remains on the original samples. Audio playback is browser-decoded,
uncalibrated, possibly resampled; it is not raw I/Q radio data.
No signal is generated when a source fails. Last valid data may remain
visible with an unavailable status.

## Sources
- NOAA: https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json and
  https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json
- USGS: https://www.usgs.gov/tools/web-service-geomagnetism-data ;
  https://geomag.usgs.gov/ws/docs
- EarthScope: https://service.earthscope.org/fdsnws/dataselect/1/ ;
  https://ds.iris.edu/files/documents/GeoCSV.pdf
- Sierra Nevada ELF: https://zenodo.org/records/6348930
- Voyager: https://space.physics.uiowa.edu/plasma-wave/voyager-audio.html ;
  https://space.physics.uiowa.edu/plasma-wave/voyager/v1pws_jupiter_flyby.html
  Original space audio recordings provided courtesy of NASA and the University
  of Iowa (CC BY 3.0 for the Jupiter recording).
- Pulsars: https://www.jb.man.ac.uk/pulsar/Education/Sounds/
- Radio JOVE: https://rag.mbo.org.au/jove_audio/
- Images: https://science.nasa.gov/resource/blue-marble/ ;
  https://sdo.gsfc.nasa.gov/ ;
  https://science.nasa.gov/photojournal/voyager-the-explorer/

The code license does not apply to RIYU marks, third-party imagery, audio,
provider data or fonts. Follow each provider's terms and attribution.
No affiliation or scientific endorsement is implied.

## Validation
`npm test`: 12 unit/fixture tests passed locally, including weak-tone FFT,
short windows, silence, deterministic density, segment boundaries, IAGA and
GeoCSV fixture parsing, correlation and contrast. Static HTML hook check:
60 referenced IDs present with no duplicates. JavaScript syntax checked.
The revised UI preserves all 65 original HTML IDs; the 12 existing numerical
tests were rerun successfully. The local Chromium executable is unavailable;
visual/browser integration and live remote source/CORS remain unverified.
The NOAA and audio functions were exercised by the owner on v0.1.0; that is
not an end-to-end pass of this upgrade. No live Schumann or Radio JOVE feed
is claimed. Image, font, API and remote audio availability depend on third
parties. A successful fixture test does not prove a live endpoint works.

