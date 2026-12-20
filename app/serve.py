"""Local runner. Import app's selector policy before starting the Windows loop."""

import argparse
import asyncio

import uvicorn

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8090)
    config = uvicorn.Config(
        "app.main:app", host="127.0.0.1", port=parser.parse_args().port, access_log=False
    )
    server = uvicorn.Server(config)
    asyncio.run(server.serve())
