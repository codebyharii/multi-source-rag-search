.PHONY: up down logs ps build test lint eval

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

ps:
	docker compose ps

build:
	docker compose build

test:
	cd backend && pytest

lint:
	cd backend && ruff check . && mypy app
	cd frontend && npm run lint

eval:
	cd backend && python3 -m eval.run_eval
