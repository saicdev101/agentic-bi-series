# Reconcile gross profit across two periods

Run `python -B examples/08-revenue-growth-declining-profit/verify.py` from the repository root with Python 3.10 or newer. The example uses synthetic data and standard-library SQLite. It executes the bridge and checks that its steps add up to the observed change.

The bridge first applies current total units at the prior mix and economics, then current product mix, then current net price, then current unit cost. This is one explicit ordering, so the effects are an arithmetic decomposition under that ordering. Products exist in both periods and the prior period has positive sales. A real bridge would need separate rules for products entering or leaving the assortment.

Revenue rises from $4,500 to $5,040. Gross profit falls from $2,000 to $1,760. The bridge explains the $240 change with volume +$800, mix −$600, price −$360, and unit cost −$80. Gross profit here is net sales less the product cost of units sold. The fixture cannot establish the causal effect of the promotion.
