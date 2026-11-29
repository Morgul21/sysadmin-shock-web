# Sysadmin Shock — frontend

Il frontend Angular di [sysadmin-shock](../sysadmin-shock): basi, challenge e Oracolo, con il
terminale nella sandbox. Fa le stesse cose della UI inclusa nel backend (`src/breakfix/static/`),
sulla stessa API: il backend non cambia.

## Cosa serve

- **Node.js ≥ 22.22.3 o ≥ 24.15** (Angular 22). Con nvm-windows: `nvm install 24` e `nvm use 24`.
- **Il backend acceso**: dalla cartella di sysadmin-shock, `docker compose up -d` (oppure `breakfix-ui`).
  Risponde su `http://localhost:8000`.

## Sviluppo

```powershell
npm install
npm start          # ng serve su http://localhost:4200, con il proxy verso il backend
npm test           # i test (Vitest), senza backend
npm run build      # la build in dist/sysadmin-shock-web/browser
```

`ng serve` inoltra `/api` e `/ws` al backend su `localhost:8000` ([proxy.conf.json](proxy.conf.json)).

## In container

```powershell
docker compose up --build -d     # builda (con i test), poi nginx su http://localhost:8080
docker compose down
```

nginx serve la build e inoltra `/api` e `/ws` al backend. Di default il backend è la porta 8000 del PC
(`http://host.docker.internal:8000`); se sta altrove si imposta `BACKEND_URL` (es. in un `.env` accanto a
[compose.yaml](compose.yaml)). Come per il backend, la porta è pubblicata solo su `127.0.0.1`: la pagina
apre una shell di root nella sandbox.

## Perché pagina e API devono stare sulla stessa origine

Il backend rifiuta le richieste che cambiano stato (POST e il websocket del terminale) se l'`Origin` non è
`http://<Host>` (`same_origin` in `web.py`): un altro sito aperto nel browser non deve poter avviare
scenari né aprire il terminale. Per questo il frontend non chiama `localhost:8000` direttamente, che
sarebbe un'altra origine e richiederebbe di allentare il controllo con CORS: passa da un proxy che tiene
l'Host chiesto dal browser.

- in sviluppo, il proxy di `ng serve` non riscrive l'Host (niente `changeOrigin`);
- in container, nginx inoltra `Host $http_host` ([nginx/default.conf.template](nginx/default.conf.template)).

Verificato su tutti e due: POST e websocket dalla pagina passano, gli stessi con l'`Origin` di un altro
sito ricevono 403.

## Com'è fatto

| Pezzo | File |
|---|---|
| Tipi delle risposte dell'API (scritti a mano: il backend restituisce `dict[str, Any]`) | [src/app/api/types.ts](src/app/api/types.ts) |
| Client dell'API e messaggi d'errore (`detail` di FastAPI) | [src/app/api/api.ts](src/app/api/api.ts) |
| Stato: lezioni, ticket, cosa è attivo nella sandbox, avvio di una sandbox nuova | [src/app/core/session.ts](src/app/core/session.ts) |
| Progresso nel browser (stessa chiave della UI del backend) | [src/app/core/progress.ts](src/app/core/progress.ts) |
| Terminale: xterm.js + websocket, uno per tutta l'app | [src/app/terminal/](src/app/terminal/) |
| Markdown minimo di lezioni e indizi, senza `innerHTML` | [src/app/text/](src/app/text/) |
| Mappe (basi e challenge) e pagina di lavoro | [src/app/pages/](src/app/pages/) |
| Ticket, esercizio, Oracolo, indizi, tutor, modello AI, fixer | [src/app/work/](src/app/work/) |

Cosa cambia rispetto alla UI del backend:
- **indirizzi senza `#`**: `/basi/5/2`, `/challenge/3`, `/oracolo`. nginx e `ng serve` rispondono con
  `index.html` a ogni indirizzo dell'app;
- **niente HTML costruito a mano**: lezioni, indizi e risposte del tutor diventano una struttura che i
  template disegnano. Un testo con dei tag resta testo, e i blocchi ` ```prova ` sono pulsanti veri;
- **una vista nuova a ogni render**: indizi aperti, verdetto, tutor e fixer ripartono da capo quando si
  apre un ticket o un esercizio, come prima, ma perché il componente viene ricreato e non perché qualcuno
  azzera i campi a mano;
- **il terminale sopravvive alle pagine**: tornando alla mappa e poi al ticket la sessione è la stessa.

Come prima, la sandbox riparte solo se l'esercizio o il ticket chiesto non è già quello attivo, e
"Confronta con l'AI" compare solo a ticket risolto (lo verifica un test).

**Il progresso non si trasferisce da solo.** Esercizi superati e ticket risolti stanno nel `localStorage`
del browser, che è separato per origine: quello fatto su `localhost:8000` non si vede su `:4200` né su
`:8080`. Il formato è lo stesso, quindi si può copiare a mano la chiave `breakfix.progress`.

## Limiti noti

- I tipi in [types.ts](src/app/api/types.ts) vanno tenuti allineati a mano con le viste di `web.py`.
  Il passo successivo è dare al backend dei modelli Pydantic di risposta: a quel punto l'OpenAPI
  descrive tutto e i tipi si generano.
- La UI inclusa nel backend c'è ancora: le due convivono finché questa non la sostituisce.
