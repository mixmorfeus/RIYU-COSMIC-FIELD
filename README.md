# RIYU COSMIC FIELD
RIYU STUDIO · REP LAB — osservatorio sperimentale indipendente, v0.1.0.

## Avvio
Nessun backend, servizio privato, token, libreria CDN o installazione in IAM. Servire la directory via HTTP locale:
```bash
python3 -m http.server 8765
```
Aprire http://localhost:8765/ . Non usare file:// perché l'app utilizza moduli ES.
Per GitHub Pages selezionare **Settings → Pages → Deploy from a branch → main / (root)**, dopo avere caricato i file. Il repository deve essere pubblico come richiesto dal progetto. Non pubblicare l'archivio privato originale o dati di IAM.

## Uso
1. Campo magnetico o vento solare: selezionare canale, acquisire le misure e, se desiderato, aggiornare ogni minuto.
2. Voyager e pulsar: aprire l'archivio ufficiale, scaricare una registrazione e importare il file. Non sono dirette.
3. Radio JOVE: il link pubblico conduce al ricevitore originale. Per l'analisi nel sito è necessario un URL media HTTPS accessibile via CORS e autorizzato dal gestore. Il flusso diretto non è ancora integrato con un URL preconfigurato.
4. Si possono anche importare file locali o JSON RTSW; la provenienza di un file utente non è autenticata.
5. Il dispositivo non genera forme o segnali di riserva. Se la fonte non risponde, lo stato è esplicito; eventuale ultima misura conservata non è nuova telemetria.

## Motore e tracciabilità
Evoluzione del RIYU Audio Field IAM STEP294/295B: conserva il contesto WebGL e il quad di rendering, la struttura HTML/CSS/JS e Web Audio; sostituisce le quattro modalità procedurali con l'unica relazione di ritardo x(t),x(t−τ). Densità di occupazione su 256×256, colore logaritmico e guadagno puramente visivo. La forma emerge dai campioni e dal ritardo scelto; non è una mappa fisica dello spazio. Nessun tempo artificiale, rumore, seed, sorgente casuale o oscillatore alimenta il campo.

FFT radix-2 in Float64, finestra Hann, detrend medio, normalizzazione per guadagno coerente; fino a 32768 campioni **reali**. La risoluzione è Fs/N. L'ampiezza spettrale è espressa in dB rispetto a una unità del dato; non è una sensibilità radiometrica calibrata. Per i dati RTSW viene selezionata l'ultima sequenza contigua da un solo satellite attivo, senza interpolare lacune. Il grafico conserva ampiezze fisiche originali e metadati. Il ritratto di fase utilizza normalizzazione esplicita ±4 RMS AC o scala fissa. Il segnale audio passa per la decodifica del browser e può essere ricampionato. Non è un'estrazione I/Q originale.

Sonificazione opzionale per i dati NOAA: rimozione media, normalizzazione di picco, interpolazione lineare a 8000 campioni/s, riproduzione corrispondente a 200 campioni originali/s. Accelerazione 12000× rispetto al campione/minuto. L'audio così prodotto non viene reinserito nel motore. Non è un suono misurato.

Lo spettrogramma conserva massimo 120 finestre successive, non un archivio permanente; con NOAA si aggiorna solo a nuova misura. L'esportazione JSON conserva il payload ricevuto (NOAA) e l'ultima finestra di campioni analizzata; per audio non salva automaticamente l'intero flusso.

## Fonti e licenze
- NOAA SWPC RTSW — [specifica aggiornata 2026](https://www.weather.gov/media/notification/pdf_2026/scn26-21_Data_Format_Changes_Impacting_SWPC_Products.pdf); [magnetometro](https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json), [vento](https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json).
- NASA / University of Iowa — [Voyager PWS audio](https://space.physics.uiowa.edu/plasma-wave/voyager-audio.html) e [metadati PDS](https://pds.nasa.gov/ds-view/pds/viewBundle.jsp?identifier=urn%3Anasa%3Apds%3Avoyager1.pws.wf). I dati sono acquisiti con AGC; possibili lacune e rumori strumentali. L'archivio audio dell'università ha proprie condizioni: nessun file viene redistribuito dal progetto.
- University of Manchester — [Jodrell Bank Pulsar Sounds](https://www.jb.man.ac.uk/pulsar/Education/Sounds/).
- MBO Radio Astronomy — [Radio JOVE live](https://rag.mbo.org.au/jove_audio/), [documentazione ricevitore](https://rag.mbo.org.au/jove/); possibili interferenze terrestri e riavvio del flusso ogni ora.
- GitHub Pages — [configurazione sito statico](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Le fonti sono documentate e linkate; l'accesso remoto dal browser e il CORS non sono stati verificati nel workspace. Nessuna affiliazione con NASA, NOAA o gli osservatori. Non si dimostra un messaggio, origine intelligente o nuova scoperta da un'immagine del campo.

## Collaudo
`npm test`: 7 test numerici/validazione passati. Il test FFT verifica la frequenza e ampiezza della sinusoide di riferimento (test sintetico isolato, 32768 campioni, ampiezza 1e-6).
`node tests/browser.test.cjs`: test end-to-end con Playwright e Chromium (se installati). Impostare CHROMIUM_PATH se serve. Il tentativo in questo workspace è stato bloccato dall'assenza del binario Chromium. Non dichiarato superato. I test sintetici non alimentano l'app pubblica.
