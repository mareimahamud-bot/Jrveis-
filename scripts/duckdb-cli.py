#!/usr/bin/env python3
import sys, json, duckdb
args = sys.argv[1:]
if '--version' in args or '-version' in args:
    print(duckdb.__version__); raise SystemExit(0)
sql = args[args.index('-c') + 1] if '-c' in args else sys.stdin.read()
cur = duckdb.connect().execute(sql)
cols = [d[0] for d in cur.description]
print(json.dumps([dict(zip(cols, r)) for r in cur.fetchall()], default=str))
