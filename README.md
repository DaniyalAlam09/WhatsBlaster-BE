# WhatsBlaster Backend (Render)

## Overview

Node.js + Express backend integrating Green-API to send WhatsApp messages.

## Environment

Create `server/.env` (not committed):

```
PORT=5000
ID_INSTANCE=your_id_instance
API_TOKEN_INSTANCE=your_api_token
# MOCK_MODE=false   # keep off for real sends
```

## Run locally

```
npm install
npm run dev   # nodemon
# or
npm start
```

## Deploy (Render)

- Root: `server/`
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: `PORT`, `ID_INSTANCE`, `API_TOKEN_INSTANCE`, optionally `MOCK_MODE`

## Endpoint

POST `/api/send-messages`

```
{
  "phoneNumber": "+923070019351",
  "country": "PK",
  "message": "Hello",
  "counter": 1,
  "delay": 1000
}
```
