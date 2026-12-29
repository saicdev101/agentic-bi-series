# Follow one BI question to the database

Run `python -B examples/02-how-ai-answers-data-questions/demo.py` from the repository root with Python 3.10 or later. No external packages or credentials are needed.

The fixed model request asks for January 11, 2026. The application independently supplies the East warehouse scope and looks up orders received during that UTC day. East returns two orders. The sample contains a West order and an East order at the next midnight to check that neither is counted. A payload that tries to add a warehouse override is rejected.

The tool request and the East scope stand in for a model response and an authenticated session. Python prints the answer from the actual SQLite result. The demo does not run a model or implement production authentication.
