import argparse
import json
import sqlite3
from contextlib import closing
from decimal import Decimal
from pathlib import Path


HERE = Path(__file__).resolve().parent
SHIPPING_EXAMPLE = HERE.parent / '10-text-to-sql-vs-semantic-to-sql'
DATABASE = HERE.parent / 'truestar_schema' / 'data' / 'truestar.db'
GOLDEN = SHIPPING_EXAMPLE / 'shipping_by_channel.sql'
CANDIDATES = {
    'equivalent': HERE / 'equivalent.sql',
    'regressed': SHIPPING_EXAMPLE / 'naive.sql',
}


def keyed_result(db, sql, case):
    cursor = db.execute(sql, case['params'])
    key_column, value_column = case['key'], case['value']
    columns = [column[0] for column in cursor.description or ()]
    if sorted(columns) != sorted([key_column, value_column]):
        raise ValueError(f'Unexpected result columns: {columns}')

    results = {}
    for row in cursor:
        key, value = row[key_column], row[value_column]
        if not isinstance(key, str) or key in results:
            raise ValueError(f'Expected a unique text key, got {key!r}')
        if not isinstance(value, (int, float)):
            raise ValueError(f'Expected a numeric USD value for {key!r}')
        amount = Decimal(str(value))
        if not amount.is_finite():
            raise ValueError(f'Expected a finite USD value for {key!r}')
        results[key] = amount
    return results


def differences(expected, actual, tolerance):
    for key in sorted(expected.keys() - actual.keys()):
        yield f'{key}: missing row'
    for key in sorted(actual.keys() - expected.keys()):
        yield f'{key}: unexpected row'
    for key in sorted(expected.keys() & actual.keys()):
        delta = actual[key] - expected[key]
        if abs(delta) > tolerance:
            yield f'{key}: expected {expected[key]:,.2f}, got {actual[key]:,.2f} (delta {delta:+,.2f})'


def main():
    parser = argparse.ArgumentParser(description='Compare checked-in SQL on synthetic data.')
    parser.add_argument('--candidate', choices=CANDIDATES, default='equivalent')
    args = parser.parse_args()
    cases = json.loads((HERE / 'cases.json').read_text(encoding='utf-8'))
    golden = GOLDEN.read_text(encoding='utf-8')
    candidate = CANDIDATES[args.candidate].read_text(encoding='utf-8')
    failures = 0

    with closing(sqlite3.connect(f'{DATABASE.as_uri()}?mode=ro', uri=True)) as db:
        db.row_factory = sqlite3.Row
        for case in cases:
            expected = keyed_result(db, golden, case)
            try:
                actual = keyed_result(db, candidate, case)
                issues = list(differences(expected, actual, Decimal(case['absolute_tolerance_usd'])))
            except (sqlite3.Error, ValueError) as error:
                issues = [str(error)]
            failures += bool(issues)
            status = 'FAIL' if issues else 'PASS'
            print(f'{status} {case["id"]} ({len(expected)} expected rows)')
            for issue in issues:
                print(f'  {issue}')

    print(f'{len(cases) - failures}/{len(cases)} cases passed')
    return int(failures > 0)


if __name__ == '__main__':
    raise SystemExit(main())
