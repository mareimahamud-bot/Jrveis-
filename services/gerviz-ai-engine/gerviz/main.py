"""CLI entry point.

    python -m gerviz.main "Build me a website with payments"   # run one job
    python -m gerviz.main --serve                               # admin dashboard
    python -m gerviz.main --cycle                               # improvement loop
"""

from __future__ import annotations

import argparse
import json
import sys

from .engine import GervizEngine


def _print_ctx(ctx) -> None:
    d = ctx.to_dict()
    print(f"\n=== {d['task_id']} → {d['status']} ({d['latency_ms']} ms) ===")
    print(f"stage reached: {d['stage']}")
    if d.get("routing"):
        print("agents:", ", ".join(a["name"] for a in d["routing"]["agents"]))
        print("capabilities:", ", ".join(d["routing"]["capabilities"]))
    if d.get("plan"):
        print("plan:")
        for s in d["plan"]["steps"]:
            print(f"  [{s['status']:8s}] {s['title']}")
    if d.get("capability_reports"):
        print("new capabilities:")
        for r in d["capability_reports"]:
            print(f"  {r['service_id']} → {r['status']} (blocked_on={r.get('blocked_on')})")
    if d.get("quality"):
        q = d["quality"]
        print(f"quality: {q['overall']:.3f}  worst={q['worst_dimension']}")
        for i in q["issues"]:
            print(f"  ! {i}")
    print("\n--- delivered answer " + "-" * 40)
    print(d["answer"])


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="gerviz", description="Gerviz autonomous engine")
    parser.add_argument("request", nargs="?", help="customer request to execute")
    parser.add_argument("--customer", default="anonymous", help="customer/tenant id")
    parser.add_argument("--serve", action="store_true", help="start the admin dashboard")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--cycle", action="store_true", help="run one improvement cycle")
    parser.add_argument("--json", action="store_true", help="emit full JSON trace")
    args = parser.parse_args(argv)

    engine = GervizEngine()

    if args.serve:
        import uvicorn

        from .dashboard.api import create_app

        uvicorn.run(create_app(engine), host="0.0.0.0", port=args.port)
        return 0

    if args.cycle:
        report = engine.run_improvement_cycle()
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0

    if not args.request:
        parser.print_help()
        return 1

    ctx = engine.handle_request(args.request, customer_id=args.customer)
    if args.json:
        print(json.dumps(ctx.to_dict(), indent=2, ensure_ascii=False))
    else:
        _print_ctx(ctx)
    return 0 if ctx.status in ("completed", "completed_with_warnings") else 2


if __name__ == "__main__":
    sys.exit(main())
