# RIYU COSMIC FIELD v0.3.0 — Live Observatory (preview)

Independent open-source browser experiment. No backend, IAM access, archive download,
simulated observation or substitute signal. Previous versions remain unchanged.
The approved v0.2.0 artwork and original RIYU marks are reused via relative paths.
Michroma remains the title font; illustrations are contextual, not live images.

## Acquisition
- NOAA RTSW magnetic field and solar wind: updated every minute.
- USGS BOU ground field and INTERMAGNET best-available XYZF: rolling two-hour
  UTC request ending ten minutes earlier, refreshed every five minutes.
  Missing components are independent; 99999 is not a measurement.
- ORFEUS public JSON WebSocket: subscribe to BE.ANSA (Belgium), use the first
  valid channel only, retain up to 32768 consecutive samples, reset on gaps.
  Channel and cadence come from the packet. Raw digital counts.
  EarthScope Dataselect is deliberately not polled.
- Candidate receiver streams: Cumiana, Todmorden, Warsaw and MBO.
  CORS-enabled HTTPS audio required. Failed connections are retried, with bounded
  backoff. No HTTP fallback. e-CALLISTO remains unavailable until its continuous
  adapter is validated.
- Only the selected source is connected, preventing needless provider requests.
  Reconnect is automatic while the page is open and acquisition is enabled.
  Stale or missing measurements never produce an active indicator.
  The last valid window is retained on failure and explicitly marked not live.
- Astronomy tab: LTE / IMCCE Miriade VOTable, 90 daily geocentric predicted
  epochs for a selected comet. Predictions are separate from signal acquisition;
  nearest daily sample is not a computed exact close approach.

## Engine
Float64 radix-2 Hann FFT up to 32768, down to 64 actual samples; no zero
padding. Delay-pair density rendered with WebGL, relative spectrum, and
spectrogram referenced to one original signal unit (values above its
display range clip, not measurements). Original data and provenance exported
on request. Audio from numeric samples is an explicit sonification, never
the original RF waveform. Time scale, sample rate, units and UTC shown.
The engine does not improve the receiver's physical sensitivity.
Context images are not an interactive or calibrated 3D model.

## Audit performed 2026-12-23
HTTP requests with Origin https://mixmorfeus.github.io and real responses:
- NOAA MAG: 1,585,887 bytes, CORS *, 1438 contiguous samples each channel,
  FFT 1024, latest 13:06 UTC.
- NOAA WIND: 2,713,997 bytes, CORS *, 193 contiguous samples each channel,
  FFT 128, latest 13:05 UTC.
- USGS BOU: 9940 bytes, CORS *, 121 samples, FFT 64, latest 12:59 UTC.
- INTERMAGNET ARS (Russia): 8738 bytes, CORS *, 120 contiguous samples X/Y/Z,
  FFT 64, latest 12:58 UTC. F unavailable (fill values).
- AQU/DUR Italy, NGK Germany, ABG India, BMT China, KAK Japan, AAE Ethiopia:
  HAPI 1405, time outside valid range; valid catalogue IDs, not currently available.
- ORFEUS: WebSocket accepted the Pages Origin; station list and BE.ANSA
  waveform received, first HNE packet 412 samples at 200 Hz.
  Second capture: three consecutive HNZ packets, 1236 samples total, FFT 1024, 1233 plotted pairs; latest 13:13:00.205 UTC.
- Miriade: HTTP 200, CORS *, 49,902 bytes, 90 VOTable rows for 2P
  from 2026-12-23 to 2027-03-22. XML fields and rows inspected.
- VLF receiver links: HTTP 404, no CORS; not operational. MBO HTTPS candidate:
  503 at port 8000, 404 on default HTTPS port; provider advertises HTTP.
- npm test: 21 tests passed, including three actual ARS rows supplied by
  the owner, HAPI errors, FFT, rolling UTC range, stale rejection, backoff,
  packet/channel boundaries and media MIME checks. Other test values are fixtures.
- Static JS and HTML association checks and simulated DOM startup, source switching and stop test performed. Browser/WebGL/mobile
  rendering and actual audio playback are not yet certified. This is a preview,
  not a fully validated production release.

## Providers
https://services.swpc.noaa.gov/
https://geomag.usgs.gov/ws/data/
https://imag-data.bgs.ac.uk/GIN_V1/hapi/catalog
https://orfeus-eu.org/data/odc/realtime/
https://abelian.vvsindia.com/vlf/vlf.html
https://rag.mbo.org.au/jove/
https://ssp.imcce.fr/webservices/miriade/api/ephemcc/

Code: MIT. RIYU marks, illustrations, fonts and provider data are not
relicensed under MIT. No provider affiliation or endorsement implied.
