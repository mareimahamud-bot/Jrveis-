"""Section 9: shared knowledge with tenant isolation."""

from gerviz.knowledge.store import KnowledgeStore


def test_put_and_search():
    ks = KnowledgeStore()
    ks.put(title="deployment runbook", content="how to roll back a release",
           tags=["deploy"])
    hits = ks.search("how to roll back release")
    assert hits and hits[0]["score"] > 0


def test_customer_isolation(tmp_path):
    ks = KnowledgeStore(tmp_path / "k.json")
    ks.put(title="acme secret plan", content="pricing for acme only",
           customer_id="acme")
    ks.put(title="beta secret plan", content="pricing for beta only",
           customer_id="beta")

    assert ks.search("pricing", customer_id="acme")
    assert ks.search("pricing", customer_id="beta")
    # neither customer sees the other's records
    for hit in ks.search("pricing", customer_id="acme"):
        assert hit["namespace"] == "customer:acme"
    for hit in ks.search("pricing", customer_id="beta"):
        assert hit["namespace"] == "customer:beta"

    # direct get is equally isolated
    ids = [e["id"] for e in ks.search("pricing", customer_id="acme")]
    for eid in ids:
        assert ks.get(eid, customer_id="beta") is None


def test_global_visible_but_customer_private_by_default():
    ks = KnowledgeStore()
    ks.put(title="public pattern", content="use repository pattern for data access")
    ks.put(title="private", content="customer X roadmap", customer_id="x")
    assert ks.search("repository pattern", customer_id="anyone")
    assert not any(h["namespace"] == "customer:x"
                   for h in ks.search("repository pattern", customer_id="y"))


def test_persistence(tmp_path):
    path = tmp_path / "k.json"
    ks = KnowledgeStore(path)
    ks.put(title="note", content="remember the rollback command")
    again = KnowledgeStore(path)
    assert again.search("rollback command")


def test_update_overwrites_same_title_same_namespace():
    ks = KnowledgeStore()
    ks.put(title="t", content="v1", customer_id="a")
    ks.put(title="t", content="v2", customer_id="a")
    assert ks.count() == 1
    assert ks.search("v2", customer_id="a")
