.PHONY: help install dev build check test loadtest health monitor budget ops-test
help:
	@echo "Tech Empire: install dev build check test loadtest health monitor budget ops-test"
install:
	npm ci --ignore-scripts
dev:
	npm run dev
build:
	npm run build
check:
	npm run check:secrets
	npm run typecheck
	npm run lint
ops-test:
	node --test scripts/monitor.test.mjs
test: build ops-test
	node --test packages/shared/test/*.test.mjs
	node --import tsx --test apps/api/test/*.test.ts
	node --import tsx --test scripts/c003-realtime.test.mjs
	npm run test:socket
loadtest: build
	node scripts/load-local.mjs
health:
	node scripts/monitor.mjs check
monitor:
	node scripts/monitor.mjs watch
budget:
	node scripts/monitor.mjs budget
