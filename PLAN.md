# Онлайн-школа шахмат: план разработки от 0 до CMS

## Цель
Сайт онлайн-школы шахмат: лендинг, курсы/уроки, личный кабинет ученика,
шахматный задачник и турниры + полностью своя админка (CMS) для управления контентом.
Сайт **бесплатный**; монетизация — реклама и донаты (ADR-002).

## Стек (выбрано)
- **Backend:** Go (chi/echo + pgx + sqlc, миграции goose/golang-migrate)
- **Frontend:** React + TypeScript + Vite, TanStack Query, Zustand, Tailwind + shadcn/ui
- **БД:** PostgreSQL, кэш — Redis (позже)
- **Админка (CMS):** своя, на том же React-фронте (`/admin` зона) + Go API
- **Инфра:** Docker, Docker Compose, GitHub Actions; прод — VPS (решим позже),
  кандидат: k3s, если хочется k8s-практики

## Структура монорепозитория
```
chess-school/
├── backend/          # Go API
│   ├── cmd/api/          # точка входа
│   ├── internal/         # домен, сервисы, репозитории, http-хендлеры
│   ├── migrations/       # SQL-миграции
│   └── Dockerfile
├── frontend/         # React (публичный сайт + /admin)
│   └── Dockerfile
├── infra/            # инфраструктура
│   ├── compose/          # docker-compose.dev.yml, prod.yml
│   ├── nginx/ или traefik/
│   └── monitoring/       # prometheus, grafana, loki (позже)
├── docs/             # ADR, API-контракты, runbook'и
├── .github/workflows/ # CI/CD
├── Makefile          # или Taskfile
└── PLAN.md           # этот план
```

---

## Этап 0. Фундамент репозитория (1–2 дня)
- [ ] Создать репозиторий на GitHub, клонировать локально
- [ ] README, .gitignore, LICENSE
- [ ] Ветка `main` + branch protection, работа через PR
- [ ] Conventional Commits (commitlint), pre-commit hooks (husky или lefthook)
- [ ] ADR-001: фиксируем стек и структуру (документ-решение)

## Этап 1. DevOps-скелет (сразу, ты в теме)
- [ ] docker-compose.dev.yml: postgres, backend (air — hot reload), frontend (vite dev)
- [ ] Makefile: `make up / down / migrate / lint / test / build`
- [ ] CI в GitHub Actions: lint (golangci-lint + eslint) → тесты → сборка образов
- [ ] Публикация образов в GHCR по тегам (`main` → `:sha`, `:latest`)
- [ ] (позже) CD: деплой на VPS по merge в `main`, secrets через GitHub Environments

## Этап 2. Скелет backend на Go (неделя)
- [ ] HTTP-сервер, роутер, middleware (logging, recover, CORS, request-id)
- [ ] Конфиг через env-переменные, структурированные логи (slog), healthcheck `/healthz`
- [ ] Подключение Postgres, пул соединений, миграции
- [ ] Аутентификация: регистрация/логин, JWT access + refresh, роли
      (`student`, `teacher`, `admin`) — RBAC-мидлварь
- [ ] Первые таблицы: users, roles, sessions
- [ ] Тесты: unit на сервисах, интеграционные на репозиториях (testcontainers)

## Этап 3. Скелет frontend (параллельно с этапом 2)
- [ ] Vite + React + TS, ESLint/Prettier, алиасы
- [ ] Роутинг (react-router), макет сайта: шапка, футер, страницы
- [ ] API-клиент (axios/fetch wrapper), TanStack Query
- [ ] Страницы: главная (лендинг), каталог курсов, страница курса, логин/регистрация

## Этап 4. MVP-контент и админка (2–3 недели) — ядро CMS
- [ ] Модели: Course, Module, Lesson, Page (для лендинга), News
- [ ] CRUD API с ролями + валидацией
- [ ] Админ-зона `/admin`: таблицы со списками, формы, загрузка изображений
      (хранение: локальные файлы через API, абстракция под S3)
- [ ] Видео уроков: встраивание Rutube (iframe/ссылки), самохостинг позже (ADR-002)
- [ ] Публичная часть рендерит контент из БД → сайт управляется через админку

## Этап 5. Личный кабинет ученика (1–2 недели)
- [ ] Профиль, прогресс по курсам (lesson_progress: статус + позиция плеера
      Rutube — история просмотра на сервере, ADR-002), отметки «пройдено»
- [ ] Запись на занятия (расписания, слоты, учитель подтверждает)
- [ ] Уведомления: email через SMTP-заглушку, абстракция под провайдера

## Этап 6. Шахматная специфика (2–3 недели) — главная фишка
- [ ] Модель задачи: FEN, ходы в UCI, решение, рейтинг сложности, тема
- [ ] Интерактивная доска: chess.js + react-chessboard, валидация ходов на backend
- [ ] Задачник: фильтры по темам/сложности, серия задач, статистика
- [ ] Интеграции: импорт задач из Lichess API, виджеты (стримы/турниры Lichess,
      профили chess.com)
- [ ] Позже: свои турниры (швейцарка), генерация задач из партий

## Этап 7. Монетизация: донаты и реклама (1–2 недели) — вместо оплаты за курсы (ADR-002)
- [ ] Донаты: кнопка «Поддержать проект» — платёжный провайдер (ЮKassa /
      CloudPayments / Boosty — выбрать при реализации), webhook, идемпотентность
- [ ] Модели: Donation (сумма, статус, донор), опционально Message (пожелание)
- [ ] Реклама: баннерные слоты (sidebar/между секциями лендинга), управление
      креативами и периодом показа через админку; без межстрочных в списке уроков
- [ ] Страница «Поддержать проект» + публичный список донатов (по желанию донора)

## Этап 8. Продакшн (когда MVP готов) — тут DevOps-практика на максимум
- [ ] VPS: Docker Compose prod (backend, frontend/nginx, postgres, redis) или k3s
- [ ] Reverse proxy (Traefik/Nginx), TLS Let's Encrypt, HTTP→HTTPS
- [ ] Мониторинг: Prometheus + Grafana + Alertmanager, логи Loki, uptime-пинг
- [ ] Бэкапы Postgres (pg_dump по cron + проверка восстановления!)
      — включая users и lesson_progress (история просмотра — персональные данные)
- [ ] Секреты: не в git — GitHub Environments / dotenv-vault / sops
- [ ] Zero-downtime деплой: blue-green или rolling через compose
- [ ] Опционально: Terraform для VPS/DNS/S3, stage-окружение

---

## Правила проекта
1. Каждая фича — ветка + PR, CI обязателен к зелёному
2. Миграции только вперёд, обратную совместимость API не ломаем без версии `/api/v1`
3. Секреты никогда не в репозитории
4. Решения по архитектуре фиксируем в `docs/adr/NNN-название.md`

## Порядок старта (прямо сейчас)
1. Создаёшь пустой репозиторий на GitHub и присылаешь ссылку
2. Я инициализирую структуру из Этапа 0–1 (монорепо, compose, Makefile, CI)
3. Дальше идём по этапам 2–3 параллельно
