# Strays Under Cover web app

Vite, React and TypeScript. See the [project README](../README.md), [`../DESIGN.md`](../DESIGN.md) and [`../docs/api-contract.md`](../docs/api-contract.md).

```bash
npm install
npm run dev        # real API (needs .env.local), http://localhost:5173
npm run dev:mock   # made-up data, no account, no AWS
npm run build
```

| Path | What |
|---|---|
| `src/screens/` | Home (map), ReportForm, ReportDetail, Volunteer, About |
| `src/components/MapView.tsx` | Amazon Location map through MapLibre; a simple stand-in without a key |
| `src/components/Thermometer.tsx` | The response ladder |
| `src/photo.ts` | Shrinks and re-encodes photos, dropping GPS metadata |
| `src/dev/mock.ts` | Mock API. Not part of production builds |

Phones only allow the camera button and location over HTTPS, so test those on the hosted address.
