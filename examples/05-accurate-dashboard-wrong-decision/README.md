# Rank channels by a stated objective

Run `python -B examples/05-accurate-dashboard-wrong-decision/demo.py` from the repository root with Python 3.10 or later. It uses only the standard library and a synthetic SQLite fixture.

Each row shows completed Q1 activity in USD, plus a first-purchase cohort whose customers have all had 90 days to repeat. The example defines contribution as net revenue less variable costs, including product costs, platform fees, fulfillment and paid acquisition. Fixed costs are outside this illustrative calculation. Repeat rate divides customers who bought again within 90 days by eligible new customers.

Marketplace leads on net revenue, Direct on contribution, and Partner on repeat rate. The demo uses explicit metric identifiers to simulate the handoff from a clarified request. It rejects `best_channel` and runs no model. The fixture describes historical performance and contains no evidence about the return on a new advertising investment.
