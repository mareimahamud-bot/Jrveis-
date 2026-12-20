"""Sections 4 + 13: tools, permissions on tools, and honest capability gaps."""

import pytest

from gerviz.tools.builtin import build_default_registry


@pytest.fixture()
def tools(tmp_path):
    return build_default_registry(tmp_path)


def test_tool_permission_enforcement(tools):
    res = tools.dispatch("file_write", agent_permissions=["read"],
                         path="x.txt", content="hi")
    assert res["status"] == "denied"
    res2 = tools.dispatch("file_write", agent_permissions=["write"],
                          path="x.txt", content="hi")
    assert res2["status"] == "ok"
    assert (tools.root / "x.txt").read_text() == "hi"


def test_declared_only_tool_reports_capability_missing(tools):
    res = tools.dispatch("db_query", agent_permissions=["write"], query="select 1")
    assert res["status"] == "capability_missing"


def test_unknown_tool(tools):
    assert tools.dispatch("warp_drive", agent_permissions=["admin"])["status"] == "unknown_tool"


def test_path_escape_is_blocked(tools):
    res = tools.dispatch("file_read", agent_permissions=["read"], path="../../etc/passwd")
    assert res["status"] == "error"


def test_code_analyze_real(tools):
    (tools.root / "sample.py").write_text("def a():\n    pass\n# TODO fix\n")
    res = tools.dispatch("code_analyze", agent_permissions=["read"], path="sample.py")
    assert res["status"] == "ok"
    assert res["files"] == 1 and res["functions"] == 1 and res["todos"] == 1


def test_run_tests_real_pass_and_fail(tools):
    (tools.root / "test_ok.py").write_text("def test_ok():\n    assert 1 == 1\n")
    res = tools.dispatch("run_tests", agent_permissions=["execute"])
    assert res["status"] == "ok" and res["passed"] is True

    (tools.root / "test_bad.py").write_text("def test_bad():\n    assert 1 == 2\n")
    res2 = tools.dispatch("run_tests", agent_permissions=["execute"])
    assert res2["passed"] is False


def test_registry_availability_lists(tools):
    avail = set(tools.available_names())
    declared = set(tools.declared_names())
    assert {"file_read", "file_write", "run_tests", "code_analyze"} <= avail
    assert {"db_query", "deploy", "git_ops"} <= declared
    assert avail < declared  # some capabilities are honestly not wired yet


def test_dispatch_log_recorded(tools):
    tools.dispatch("file_read", agent_permissions=["read"], path=".")
    tools.dispatch("deploy", agent_permissions=["deploy"])
    assert [c["result"] for c in tools.call_log] == ["ok", "capability_missing"]
