# ReviewRadar — мониторинг отзывов для малого бизнеса

Сервис следит за отзывами на **Яндекс Картах** и **2GIS**, мгновенно шлёт уведомление в Telegram когда появляется новый отзыв, и прикладывает готовый **AI-ответ** от Claude.

Каждый понедельник — автоматический отчёт: рейтинг, тренды, что хвалят / на что жалуются.

## Для кого

Рестораны, салоны красоты, клиники, автосервисы, магазины — любой малый бизнес с профилем на картах.

## Как работает

1. Клиент отправляет ссылку на своё заведение боту
2. Бот раз в 30 минут проверяет новые отзывы
3. Как только появился отзыв — мгновенное уведомление + готовый ответ
4. Каждый понедельник — недельная сводка с аналитикой

## Тарифы

| Тариф | Цена | Что включено |
|-------|------|-------------|
| Пробный | Бесплатно 7 дней | 1 заведение, все функции |
| Базовый | 2 900 ₽/мес | 1 заведение, уведомления, AI-ответы |
| Про | 4 900 ₽/мес | до 3 заведений + еженедельные отчёты |

## Стек

- **Bot:** Telegraf (Node.js 20)
- **AI:** Anthropic Claude Haiku
- **DB:** Supabase (PostgreSQL)
- **Payments:** YooKassa
- **Hosting:** Railway.app
- **Parsers:** Yandex Maps API, 2GIS Public API

## Быстрый старт

```bash
git clone https://github.com/nominalooo/reviewradar.git
cd reviewradar
npm install
cp .env.example .env
# Заполнить .env
```

Выполнить `src/db/schema.sql` в Supabase SQL Editor.

```bash
npm run dev
```

## Переменные окружения

| Переменная | Где взять |
|-----------|-----------|
| `BOT_TOKEN` | @BotFather → /newbot |
| `SUPABASE_URL` | Supabase → Settings → API |
| `SUPABASE_SERVICE_KEY` | Supabase → Settings → API → service_role |
| `ANTHROPIC_API_KEY` | console.anthropic.com |
| `YOOKASSA_SHOP_ID` | yookassa.ru → Настройки |
| `APP_URL` | Railway URL вашего деплоя |

## Структура

```
src/
├── index.js              # Точка входа (Express + bot + scheduler)
├── bot/index.js          # Telegram бот (регистрация, команды)
├── parsers/
│   ├── yandex.js         # Парсер Яндекс Карт
│   └── twogis.js         # Парсер 2GIS
├── ai/reply_generator.js # Генерация ответов через Claude
├── notifications/        # Отправка уведомлений в Telegram
├── scheduler/index.js    # Cron: опрос каждые 30 мин, отчёты по понедельникам
├── db/                   # Supabase клиент, схема, запросы
└── api/routes/           # Webhook YooKassa, admin dashboard

scripts/
└── add_business.js       # CLI: добавить заведение вручную
```

## Деплой на Railway

1. New Project → Deploy from GitHub → `nominalooo/reviewradar`
2. Variables → добавить все из `.env.example`
3. Railway сам запустит `npm start`

## Лицензия

MIT
