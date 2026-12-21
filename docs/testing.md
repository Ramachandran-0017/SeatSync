# Reproducing the checks

## Local results

| Check | Observed result |
| --- | --- |
| PostgreSQL 17, Python 3.11 | 14 tests passed, 93% application statement coverage (492 of 530 statements) |
| Contention | 100 distinct accounts requested the same seat in concurrent in-process HTTP requests. One hold succeeded and 99 returned HTTP 409 |
| Chrome against SQLite | Two flows passed at 1440 and 390 pixels, including registration, two seats, demo checkout, digital ticket display, cancellation and release |
| Migration | Applied the initial revision, checked schema drift, rolled back and reapplied on PostgreSQL |
| Static checks | Ruff, TypeScript, Vite build, actionlint and Compose configuration passed |
| Read-only load | 499 HTTP requests, zero failures, 6 ms median and 13 ms p95 on localhost |

The load run used one native Windows Uvicorn process, PostgreSQL 17 on the same laptop, no Redis cache, 20 simulated visitors, 10 new visitors per second, a 20-second duration and 0.3–1.2 seconds of think time. It covered 148 catalog and 351 seat-map reads. These results do not predict production latency or checkout throughput.

The payment provider, SMTP and Redis were simulated in tests. Container runtime, hosted Actions, external delivery and real sandbox credentials require separate verification.

## Commands

In the activated Python 3.11 virtual environment, run

```sh
pip install -r dev.txt
ruff check app scripts tests load
ruff format --check app scripts tests load
python -m pytest -q --cov=app --cov-report=term-missing
```

By default the suite uses temporary SQLite and skips the PostgreSQL contention test. Set TEST_DATABASE_URL to a disposable PostgreSQL database named seatsync_test using a postgresql+psycopg URL and rerun pytest. Tests create and remove a randomly named schema there. The GitHub Actions workflow provisions its own service and enforces a 90% application coverage threshold. Coverage excludes the manual organizer promotion script.

For the UI tests, install Python dependencies in the repository's .venv on Windows or activate your Python environment on Linux. Playwright starts a fresh SQLite app on port 8106.

```sh
cd web
npm ci
npm run build
npx playwright install chromium
npm run e2e
```

For read-only load testing, start SeatSync on your own machine with the PostgreSQL database URL configured. From the project root run

```sh
locust -f load/locustfile.py --host http://127.0.0.1:8090 --headless -u 20 -r 10 -t 20s --only-summary
```
