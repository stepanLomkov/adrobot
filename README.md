# Adrobot — Keitaro Campaign Manager

Веб-приложение для создания и редактирования рекламных кампаний через **Keitaro Admin API**.

## Стек технологий

- **Backend:** Python 3.11+, FastAPI, SQLAlchemy (async), SQLite (`aiosqlite`), Alembic, HTTPX
- **Frontend:** React 18, React Router, Rsbuild

## Функциональность

1. **Создаватор кампаний (`/create`):**
   - Загрузка справочников офферов, доменов, групп кампаний и источников трафика из Keitaro.
   - Создание кампании с выбранными параметрами и двумя потоками:
     - **Поток 1:** фильтр по выбранному гео-коду страны (ISO alpha-2) → редирект на `https://google.com`.
     - **Поток 2:** редирект на выбранный оффер со стартовым весом `100%`.

2. **Список и редактор кампаний (`/` и `/:id/edit`):**
   - Отображение списка кампаний и их потоков (потоки без офферов отображаются компактной строкой, потоки с офферами — таблицей управления).
   - Добавление новых офферов и мягкое удаление существующих (удалённый оффер сохраняется в локальной БД SQLite с весом `0%` и возможностью восстановления даже после пуша в Keitaro).
   - Автоматический пересчёт весов (`share`) так, чтобы сумма активных офферов всегда составляла `100%`, с поддержкой закрепления веса отдельных офферов (пин 📌).
   - Подсветка несохранённых расхождений с Keitaro, защита от потери несохранённых данных при уходе со страницы и защита от перезаписи при конкурентном редактировании (`409 Conflict`).

---

## Быстрый старт

### 1. Клонирование репозитория

```bash
git clone https://github.com/stepanLomkov/adrobot.git
cd adrobot
```

### 2. Настройка и запуск Backend

Перейдите в директорию `backend`:

```bash
cd backend
```

Создайте и активируйте виртуальное окружение:

- **Linux / macOS:**
  ```bash
  python3 -m venv venv
  source venv/bin/activate
  ```
- **Windows (PowerShell):**
  ```powershell
  python -m venv venv
  .\venv\Scripts\Activate.ps1
  ```

Установите зависимости:

```bash
pip install -r requirements.txt
```

Создайте файл `.env` на основе `.env.example` и укажите URL Keitaro Admin API и ваш `Api-Key`:

```bash
cp .env.example .env
```

Пример содержимого `backend/.env`:
```env
KEITARO_API_URL=https://etolegko.com
KEITARO_API_KEY=your_api_key_here
```

Примените миграции базы данных (создастся локальный файл `app.db` со структурой таблиц):

```bash
alembic upgrade head
```

Запустите FastAPI-сервер:

```bash
uvicorn app.main:app --reload
```

Backend будет доступен по адресу `http://localhost:8000` (Swagger-документация: `http://localhost:8000/docs`).

---

### 3. Настройка и запуск Frontend

Откройте новый терминал в директории `frontend`:

```bash
cd frontend
npm ci
npm start
```

Frontend запустится и откроется в браузере по адресу `http://localhost:3000`.
