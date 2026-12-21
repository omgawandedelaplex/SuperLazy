from bson import ObjectId

from app.modules.rag import generation


def _source(item_id, organization_id=None):
    return {
        "item_id": str(item_id),
        "organization_id": (
            str(organization_id) if organization_id is not None else None
        ),
        "content_type": "pdf",
        "page_number": 137,
        "start_time": None,
    }


def test_build_citations_resolves_personal_pdf(monkeypatch):
    user_id = ObjectId()
    item_id = ObjectId()
    query_calls = []
    item = {
        "_id": item_id,
        "user_id": user_id,
        "organization_id": None,
        "title": "Sophie's World",
        "type": "pdf",
    }

    def find_one(query, projection):
        query_calls.append((query, projection))
        return item

    monkeypatch.setattr(generation.items_collection, "find_one", find_one)

    citations = generation.build_citations(
        answer="This appears in the book [S1].",
        source_map={"S1": _source(item_id)},
        user_id=user_id,
    )

    assert citations == [
        {
            "source_id": "S1",
            "item_id": str(item_id),
            "title": "Sophie's World",
            "content_type": "pdf",
            "page_number": 137,
            "timestamp": None,
        }
    ]
    assert query_calls == [
        (
            {
                "_id": item_id,
                "user_id": user_id,
                "organization_id": None,
            },
            {"title": 1, "type": 1},
        )
    ]


def test_build_citations_resolves_organization_pdf(monkeypatch):
    user_id = ObjectId()
    organization_id = ObjectId()
    item_id = ObjectId()
    membership_calls = []
    query_calls = []
    item = {
        "_id": item_id,
        "organization_id": organization_id,
        "title": "Sophie's World",
        "type": "pdf",
    }

    def require_member(**kwargs):
        membership_calls.append(kwargs)

    def find_one(query, projection):
        query_calls.append((query, projection))
        return item

    monkeypatch.setattr(generation, "require_organization_member", require_member)
    monkeypatch.setattr(generation.items_collection, "find_one", find_one)

    citations = generation.build_citations(
        answer="This appears in the shared book 【S1†L1-L2】.",
        source_map={"S1": _source(item_id, organization_id)},
        user_id=user_id,
        organization_id=str(organization_id),
    )

    assert len(citations) == 1
    assert citations[0]["source_id"] == "S1"
    assert citations[0]["page_number"] == 137
    assert membership_calls == [
        {
            "user_id": user_id,
            "organization_id": str(organization_id),
        }
    ]
    assert query_calls == [
        (
            {"_id": item_id, "organization_id": organization_id},
            {"title": 1, "type": 1},
        )
    ]


def test_build_citations_ignores_invalid_item_id(monkeypatch):
    find_one_calls = []
    monkeypatch.setattr(
        generation.items_collection,
        "find_one",
        lambda *args: find_one_calls.append(args),
    )

    citations = generation.build_citations(
        answer="[S1]",
        source_map={"S1": _source("not-an-object-id")},
        user_id=ObjectId(),
    )

    assert citations == []
    assert find_one_calls == []


def test_build_citations_ignores_missing_mongodb_item(monkeypatch):
    monkeypatch.setattr(
        generation.items_collection,
        "find_one",
        lambda query, projection: None,
    )

    citations = generation.build_citations(
        answer="[S1]",
        source_map={"S1": _source(ObjectId())},
        user_id=ObjectId(),
    )

    assert citations == []


def test_build_citations_ignores_source_missing_from_source_map(monkeypatch):
    find_one_calls = []
    monkeypatch.setattr(
        generation.items_collection,
        "find_one",
        lambda *args: find_one_calls.append(args),
    )

    citations = generation.build_citations(
        answer="[S2]",
        source_map={"S1": _source(ObjectId())},
        user_id=ObjectId(),
    )

    assert citations == []
    assert find_one_calls == []


def test_build_citations_deduplicates_source_references(monkeypatch):
    user_id = ObjectId()
    item_id = ObjectId()
    find_one_calls = []
    monkeypatch.setattr(
        generation.items_collection,
        "find_one",
        lambda query, projection: find_one_calls.append(query)
        or {
            "_id": item_id,
            "title": "Sophie's World",
            "type": "pdf",
        },
    )

    citations = generation.build_citations(
        answer="Repeated references [S1], [S1], and 【S1†L1-L2】.",
        source_map={"S1": _source(item_id)},
        user_id=user_id,
    )

    assert len(citations) == 1
    assert len(find_one_calls) == 1
