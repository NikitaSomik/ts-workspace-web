.DEFAULT_GOAL := help
.PHONY: help install dev build contracts types check-types fmt check-fmt typecheck lint suppressions audit \
        test browser e2e verify-fast verify

MONOLITH_REF ?= main
MEET_REF ?= main
TRANSCRIPT_REF ?= main

## —— Run —————————————————————————————————————————
install:        ## Install the locked dependencies, the type generator's too
	pnpm install --frozen-lockfile
	pnpm --dir tools/openapi-types install --frozen-lockfile

dev:            ## Serve the app on http://localhost:5173 against the monolith (MONOLITH_URL=http://localhost)
	pnpm exec vite

build:          ## Build the static files into dist/
	pnpm exec vite build

## —— Contracts ———————————————————————————————————
contracts:      ## Copy the services' OpenAPI files and generate the types (MONOLITH_REF=main MEET_REF=main TRANSCRIPT_REF=main)
	bin/copy-contracts $(MONOLITH_REF) $(MEET_REF) $(TRANSCRIPT_REF)
	$(MAKE) --no-print-directory types

types:          ## Generate the types from contracts/
	bin/generate-types src/api/generated

check-types:    ## Fail when the generated types are not those of contracts/
	bin/check-types

## —— Checks ——————————————————————————————————————
fmt:            ## Format the code
	pnpm exec prettier --write --log-level warn .

check-fmt:      ## Fail on code that Prettier would change
	pnpm exec prettier --check .

typecheck:      ## Run TypeScript
	pnpm exec tsc -p .
	pnpm exec tsc -p e2e

lint:           ## Run Oxlint with its type-aware rules, and Stylelint
	pnpm exec oxlint --type-aware --deny-warnings
	pnpm exec stylelint 'src/**/*.css'

suppressions:   ## Refuse comments that switch a check off, and skipped tests
	bin/no-suppressions

audit:          ## Check the dependencies for known vulnerabilities
	pnpm audit
	pnpm --dir tools/openapi-types audit

test:           ## Run the unit and screen tests
	pnpm exec vitest run

browser:        ## Install the browser of the end-to-end tests
	pnpm exec playwright install --with-deps --only-shell chromium

e2e:            ## Walk the main path in a browser; the monolith and Meet must be running
	pnpm exec playwright test

verify-fast:    ## Everything of `make verify` that needs neither the network nor the services
verify-fast: suppressions check-types check-fmt typecheck lint test

verify:         ## Everything CI runs; the monolith and Meet must be running
verify: verify-fast audit build e2e

## —— Help ————————————————————————————————————————
help:           ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*##' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'
