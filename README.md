# Carreata de Natal Netgo

Landing page com mapa interativo de rotas (**Natal**, **Macaíba** e **São Gonçalo do Amarante**) e rastreamento GPS em tempo real do veículo da carreata.

## Desenvolvimento local

```bash
npm install
npm run dev
```

Isso inicia simultaneamente:
- **API + SSE em tempo real:** `http://127.0.0.1:3001`
- **Frontend Vite:** `http://127.0.0.1:5173` (com proxy `/api` → `3001`)

Para alterar o PIN do motorista (padrão de desenvolvimento: `netgo2026`):

```bash
DRIVER_PIN=seu_pin_seguro npm run dev
```

## Produção

```bash
npm run build
DRIVER_PIN=seu_pin_seguro npm start
```

Em produção, `server/index.mjs` serve tanto os arquivos estáticos de `dist/` (incluindo a rota `/motorista`) quanto os endpoints `/api/*` e a stream SSE `/api/live/stream`.

## Editando cidades, datas e rotas

Todos os dados do evento ficam centralizados em `src/data/carreata.ts`.

## Como transmitir a localização pelo celular

### Opção 1 — Web App `/motorista` (painel do veículo)
1. Acesse `https://seu-dominio/motorista` no celular (pode adicionar à tela inicial como app).
2. Entre com o `DRIVER_PIN`.
3. Escolha a cidade da noite, o status e toque em **Iniciar transmissão GPS**.
4. **Importante:** navegadores móveis exigem **HTTPS** para liberar o GPS (exceto `localhost`) e pausam o envio se a tela for bloqueada — mantenha a tela aberta no painel com o carregador conectado.

### Opção 2 — App nativo em segundo plano (tela bloqueada)
O backend aceita envio contínuo em segundo plano de:
- **Traccar Client (Android/iOS):** configure a URL do servidor como `https://seu-dominio/api/ingest/traccar?pin=SEU_PIN&city=natal` (altere `city` para `natal`, `macaiba` ou `sao-goncalo`).
- **OwnTracks (modo HTTP):** configure o endpoint para `https://seu-dominio/api/ingest/owntracks?pin=SEU_PIN&city=natal`.
