# The same metric in a report and an assistant

Run `python examples/01-traditional-bi-to-agentic-bi/demo.py` from the repository root with Python 3.10 or newer. The example uses an in-memory SQLite database with five synthetic orders and the Python standard library.

Both routes show East with two backorders and West with one. A request to expedite orders is rejected. The tool payload is fixed so you can inspect what the application executes. This exercise covers a metric allowlist and one read operation. Production access rules and model behavior require separate tests.
