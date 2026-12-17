# Tour de Yucca (VEK)

Drie websites uit één repository. In Railway zijn dat drie diensten in één project:

| Dienst | Variabelen | Volume |
|---|---|---|
| `dashboard` | `SITE=dashboard`, `PORT=8080`, `DASHBOARD_PASSWORD`, `ANTHROPIC_API_KEY`, `MEEDOEN_URL`, `TV_URL` | `/data` |
| `meedoen` | `SITE=meedoen`, `PORT=8080`, `BACKEND_URL=http://dashboard.railway.internal:8080` | geen |
| `tv` | `SITE=tv`, `PORT=8080`, `BACKEND_URL=http://dashboard.railway.internal:8080`, `MEEDOEN_URL` | geen |

- De dienst `dashboard` bewaart alle gegevens en filmpjes. Zonder volume verdwijnen die bij elke herstart. De dienst moet precies `dashboard` heten.
- `MEEDOEN_URL` en `TV_URL` zijn de openbare adressen, met https://. Het adres van Meedoen komt in de QR-code op de tv.
- Zonder `DASHBOARD_PASSWORD` maakt de server bij elke start een willekeurig wachtwoord aan (zie de logs).
- Zonder `ANTHROPIC_API_KEY` werkt alles, maar klokt de jury met de hand.

Lokaal, alles op één adres: `DASHBOARD_PASSWORD=test node start.js` (ffmpeg nodig), dan http://localhost:8080.
