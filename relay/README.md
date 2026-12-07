# API relay (NDJSON → JSON)

## Зачем

`transport-by.app` отдаёт данные как **NDJSON** — по одному JSON-объекту в строке,
но с заголовком `Content-Type: application/json`. Это невалидный JSON.

Side-service Zepp OS (`fetch()` в `app-side/index.js`) **сам разбирает** тело ответа
и на NDJSON падает:

```
Unexpected non-whitespace character after JSON at position 265 (line 2 column 1)
```

Из ошибки сырое тело не достаётся (`Object.keys(err)` пуст), поэтому обойти это
на стороне часов нельзя. Решение — маленькая функция, которая склеивает NDJSON
в нормальный JSON-массив:

```
POST <relay-url>   { "path": "GetScoreboard", "payload": { "StopId": "…", "Types": [0,1,2,4] } }
→    { "status": 200, "items": [ { "result": { … } }, { "result": { … } } ] }
```

## Где он живёт

DigitalOcean Functions, namespace **ZeppTransportBy** (регион `fra1`):

```
https://faas-fra1-afec6ce7.doserverless.co/api/v1/web/fn-6d0ac1ce-3192-4f24-a647-0fd06c1d8dd1/transport-relay/relay
```

Адрес **зашит в приложение** константой `RELAY_URL` (`app-side/index.js`) —
пользователь его не настраивает, без релея расписание не работает.

## Код

- `do-function/project.yml` — манифест проекта (`runtime: nodejs:18`, `web: true`).
- `do-function/packages/transport-relay/relay/index.js` — сама функция.

## Передеплой

```bash
doctl auth init                 # один раз
doctl serverless install        # один раз
doctl serverless connect fn-6d0ac1ce-3192-4f24-a647-0fd06c1d8dd1
cd relay/do-function
doctl serverless deploy .
doctl sls fn get transport-relay/relay --url
```

Проверка:

```bash
curl -s -X POST "https://faas-fra1-afec6ce7.doserverless.co/api/v1/web/fn-6d0ac1ce-3192-4f24-a647-0fd06c1d8dd1/transport-relay/relay" \
  -H "Content-Type: application/json" \
  -d '{"path":"GetScoreboard","payload":{"StopId":"56549376","Types":[0,1,2,4]}}'
```

## Особенности

- Лимиты DO Functions: таймаут до 15 мин, вход/выход до 1 МБ, 600 вызовов/мин.
- Бесплатный лимит — **90 000 GiB-секунд/мес** на команду (при 256 МБ это десятки
  тысяч вызовов); холодный старт 1–2 с.
- `nodejs:20` DO Functions пока не принимает — используется `nodejs:18`.
- Служебный файл `do-function/.deployed` в git не попадает.
