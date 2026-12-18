#!/usr/bin/env bash
# End-to-end API test. Requires the server to be running (npm start) and MongoDB reachable.
#   BASE_URL=http://localhost:4001 bash backend/tests/smoke-test.sh
set -uo pipefail

BASE="${BASE_URL:-http://localhost:4001}"
JAR="$(mktemp)"; TMP="$(mktemp)"
EMAIL="test_$(date +%s)_$RANDOM@example.com"
PASS=0; FAIL=0

check() { # check <name> <expected-status> <actual-status> [extra]
  if [ "$2" = "$3" ]; then printf '  \033[32mPASS\033[0m %-46s (%s)\n' "$1" "$3"; PASS=$((PASS+1));
  else printf '  \033[31mFAIL\033[0m %-46s expected %s got %s\n' "$1" "$2" "$3"; FAIL=$((FAIL+1)); fi
}
contains() {
  if grep -q "$2" "$TMP"; then printf '  \033[32mPASS\033[0m %-46s\n' "$1"; PASS=$((PASS+1));
  else printf '  \033[31mFAIL\033[0m %-46s (missing: %s)\n' "$1" "$2"; FAIL=$((FAIL+1)); cat "$TMP"; fi
}
req() { curl -s -o "$TMP" -w '%{http_code}' -b "$JAR" -c "$JAR" -H 'Content-Type: application/json' "$@"; }

echo "Expense Tracker API smoke test -> $BASE"

echo "— health"
check "GET /api/health" 200 "$(req "$BASE/api/health")"; contains "db connected" '"db":"connected"'

echo "— auth"
check "GET /api/auth/me (anonymous)" 401 "$(req "$BASE/api/auth/me")"
check "POST register (bad email)" 422 "$(req -X POST "$BASE/api/auth/register" -d '{"name":"T","email":"nope","password":"short"}')"
check "POST register" 201 "$(req -X POST "$BASE/api/auth/register" -d "{\"name\":\"Test User\",\"email\":\"$EMAIL\",\"password\":\"secret12345\",\"currency\":\"GHS\"}")"
check "POST register (duplicate)" 409 "$(req -X POST "$BASE/api/auth/register" -d "{\"name\":\"Test User\",\"email\":\"$EMAIL\",\"password\":\"secret12345\"}")"
check "GET me (session cookie)" 200 "$(req "$BASE/api/auth/me")"; contains "returns the user" "$EMAIL"
check "POST login (wrong password)" 401 "$(req -X POST "$BASE/api/auth/login" -d "{\"email\":\"$EMAIL\",\"password\":\"wrongwrong\"}")"
check "POST login" 200 "$(req -X POST "$BASE/api/auth/login" -d "{\"email\":\"$EMAIL\",\"password\":\"secret12345\"}")"

echo "— transactions"
TODAY="$(date +%Y-%m-%d)"; MONTH="$(date +%Y-%m)"
check "POST transaction (invalid amount)" 422 "$(req -X POST "$BASE/api/transactions" -d "{\"type\":\"expense\",\"amount\":-5,\"category\":\"Food\",\"date\":\"$TODAY\"}")"
check "POST income" 201 "$(req -X POST "$BASE/api/transactions" -d "{\"type\":\"income\",\"amount\":2500.50,\"category\":\"Salary\",\"note\":\"December pay\",\"date\":\"$TODAY\"}")"
check "POST expense" 201 "$(req -X POST "$BASE/api/transactions" -d "{\"type\":\"expense\",\"amount\":120.25,\"category\":\"Groceries\",\"note\":\"Market run\",\"date\":\"$TODAY\",\"method\":\"cash\"}")"
TX_ID=$(grep -o '"id":"[a-f0-9]\{24\}"' "$TMP" | head -1 | cut -d'"' -f4)
check "GET transactions" 200 "$(req "$BASE/api/transactions")"
contains "amount stored in minor units" '"amount":12025'
contains "totals computed" '"balance":238025'
check "GET search q=market" 200 "$(req "$BASE/api/transactions?q=market")"; contains "search matches note" 'Market run'
check "GET filter type=income" 200 "$(req "$BASE/api/transactions?type=income")"; contains "filter excludes expenses" '"total":1'
check "GET filter by amount range" 200 "$(req "$BASE/api/transactions?min=1000&max=3000")"; contains "range filter works" '"total":1'
check "PATCH transaction" 200 "$(req -X PATCH "$BASE/api/transactions/$TX_ID" -d '{"amount":99.99,"note":"Adjusted"}')"; contains "update applied" '"amount":9999'
check "PATCH unknown id" 404 "$(req -X PATCH "$BASE/api/transactions/ffffffffffffffffffffffff" -d '{"amount":1}')"
check "PATCH malformed id" 422 "$(req -X PATCH "$BASE/api/transactions/not-an-id" -d '{"amount":1}')"
check "GET categories" 200 "$(req "$BASE/api/transactions/categories")"; contains "categories listed" 'Groceries'

echo "— budgets"
check "PUT budget" 201 "$(req -X PUT "$BASE/api/budgets" -d '{"category":"Groceries","limit":500}')"
check "PUT budget (upsert same category)" 201 "$(req -X PUT "$BASE/api/budgets" -d '{"category":"Groceries","limit":600}')"
BUDGET_ID=$(grep -o '"id":"[a-f0-9]\{24\}"' "$TMP" | head -1 | cut -d'"' -f4)
check "GET budgets" 200 "$(req "$BASE/api/budgets?month=$MONTH")"
contains "budget limit updated not duplicated" '"limit":60000'
contains "spend tracked against budget" '"spent":9999'

echo "— reports"
check "GET monthly report" 200 "$(req "$BASE/api/reports/monthly?month=$MONTH")"; contains "category breakdown present" 'expenseByCategory'
check "GET weekly report" 200 "$(req "$BASE/api/reports/weekly")"; contains "weekly days series" '"days"'
check "GET trend" 200 "$(req "$BASE/api/reports/trend?months=6")"; contains "trend series" '"trend"'
check "GET monthly (bad month format)" 422 "$(req "$BASE/api/reports/monthly?month=2026-13-01")"

echo "— ownership isolation"
OTHER="other_$(date +%s)_$RANDOM@example.com"; JAR2="$(mktemp)"
curl -s -o /dev/null -c "$JAR2" -H 'Content-Type: application/json' -X POST "$BASE/api/auth/register" -d "{\"name\":\"Other\",\"email\":\"$OTHER\",\"password\":\"secret12345\"}"
code=$(curl -s -o "$TMP" -w '%{http_code}' -b "$JAR2" -X PATCH "$BASE/api/transactions/$TX_ID" -H 'Content-Type: application/json' -d '{"amount":1}')
check "other user cannot edit my transaction" 404 "$code"
code=$(curl -s -o "$TMP" -w '%{http_code}' -b "$JAR2" "$BASE/api/transactions")
check "other user sees empty ledger" 200 "$code"; contains "isolation holds" '"total":0'

echo "— cleanup"
check "DELETE budget" 204 "$(req -X DELETE "$BASE/api/budgets/$BUDGET_ID")"
check "DELETE transaction" 204 "$(req -X DELETE "$BASE/api/transactions/$TX_ID")"
check "DELETE again -> 404" 404 "$(req -X DELETE "$BASE/api/transactions/$TX_ID")"
check "POST logout" 200 "$(req -X POST "$BASE/api/auth/logout")"
check "GET me after logout" 401 "$(req "$BASE/api/auth/me")"
check "unknown route" 404 "$(req "$BASE/api/does-not-exist")"

rm -f "$JAR" "$JAR2" "$TMP"
echo
echo "  $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
