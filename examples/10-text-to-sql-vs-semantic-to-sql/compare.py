import sqlite3
from contextlib import closing
from datetime import date
from decimal import Decimal
from pathlib import Path


HERE = Path(__file__).resolve().parent
DATABASE = HERE.parent / 'truestar_schema' / 'data' / 'truestar.db'
QUERIES = {('shipping_revenue', 'sales_channel'): 'shipping_by_channel.sql'}


def compile_query(metric: str, group_by: str) -> str:
    """Resolve a supported metric and dimension to its maintained SQL."""
    filename = QUERIES.get((metric, group_by))
    if filename is None:
        raise ValueError(f'Unsupported metric and dimension: {metric}, {group_by}')
    return (HERE / filename).read_text(encoding='utf-8')


def main() -> None:
    bounds = {
        'start_date': date(2026, 1, 1).isoformat(),
        'end_date': date(2027, 1, 1).isoformat(),
    }
    raw_query = (HERE / 'naive.sql').read_text(encoding='utf-8')
    governed_query = compile_query('shipping_revenue', 'sales_channel')

    with closing(sqlite3.connect(f'{DATABASE.as_uri()}?mode=ro', uri=True)) as db:
        raw = {
            channel: Decimal(str(amount))
            for channel, amount in db.execute(raw_query, bounds)
        }
        governed = {
            channel: Decimal(str(amount))
            for channel, amount in db.execute(governed_query, bounds)
        }

    print(f'{"Channel":<10}{"Raw SQL":>12}{"Governed":>12}')
    for channel in governed:
        print(f'{channel:<10}{raw[channel]:>12,.2f}{governed[channel]:>12,.2f}')
    print(f'{"Total":<10}{sum(raw.values()):>12,.2f}{sum(governed.values()):>12,.2f}')


if __name__ == '__main__':
    main()
