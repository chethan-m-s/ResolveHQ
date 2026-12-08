from fastapi.testclient import TestClient

from tests.conftest import register_and_login


def test_authenticated_incident_creation_and_listing(client: TestClient) -> None:
    headers, user = register_and_login(client, "Sam Taylor", "sam@example.com")

    create_res = client.post(
        "/api/v1/incidents",
        headers=headers,
        json={
            "title": "Checkout API returning 502",
            "description": "Users in EU region see 502 Bad Gateway during checkout.",
            "severity": "HIGH",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["title"] == "Checkout API returning 502"
    assert created["severity"] == "HIGH"
    assert created["status"] == "OPEN"
    assert created["user_id"] == user["id"]

    list_res = client.get("/api/v1/incidents", headers=headers)
    assert list_res.status_code == 200
    items = list_res.json()
    assert len(items) == 1
    assert items[0]["id"] == created["id"]


def test_incident_edit_and_status_update_and_dashboard_summary(client: TestClient) -> None:
    headers, _ = register_and_login(client, "Sam Taylor", "sam@example.com")

    inc1 = client.post(
        "/api/v1/incidents",
        headers=headers,
        json={
            "title": "Redis latency spike",
            "description": "Cache response time exceeded 250ms.",
            "severity": "MEDIUM",
        },
    ).json()

    inc2 = client.post(
        "/api/v1/incidents",
        headers=headers,
        json={
            "title": "Database connection pool exhausted",
            "description": "Primary Postgres pool hit 100% utilization.",
            "severity": "CRITICAL",
        },
    ).json()

    put_res = client.put(
        f"/api/v1/incidents/{inc1['id']}",
        headers=headers,
        json={
            "title": "Cache latency spike (updated)",
            "description": "Cache response time exceeded 400ms on reads.",
            "severity": "HIGH",
        },
    )
    assert put_res.status_code == 200
    assert put_res.json()["title"] == "Cache latency spike (updated)"
    assert put_res.json()["severity"] == "HIGH"

    patch_res = client.patch(
        f"/api/v1/incidents/{inc1['id']}/status",
        headers=headers,
        json={"status": "IN_PROGRESS"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "IN_PROGRESS"

    resolve_res = client.patch(
        f"/api/v1/incidents/{inc2['id']}/status",
        headers=headers,
        json={"status": "RESOLVED"},
    )
    assert resolve_res.status_code == 200
    assert resolve_res.json()["status"] == "RESOLVED"

    summary_res = client.get("/api/v1/dashboard/summary", headers=headers)
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total"] == 2
    assert summary["open"] == 0
    assert summary["in_progress"] == 1
    assert summary["resolved"] == 1
    assert summary["by_severity"]["HIGH"] == 1
    assert summary["by_severity"]["CRITICAL"] == 1


def test_user_cannot_access_or_modify_another_users_incident(client: TestClient) -> None:
    owner_headers, _ = register_and_login(client, "Owner User", "owner@example.com")
    other_headers, _ = register_and_login(client, "Other User", "other@example.com")

    created = client.post(
        "/api/v1/incidents",
        headers=owner_headers,
        json={
            "title": "Private billing discrepancy",
            "description": "Invoice total mismatch on tenant #42.",
            "severity": "HIGH",
        },
    ).json()
    incident_id = created["id"]

    # Other user cannot list, view, edit, transition, or delete Owner's incident
    assert client.get("/api/v1/incidents", headers=other_headers).json() == []
    assert client.get(f"/api/v1/incidents/{incident_id}", headers=other_headers).status_code == 404
    assert (
        client.put(
            f"/api/v1/incidents/{incident_id}",
            headers=other_headers,
            json={
                "title": "Tampered",
                "description": "Tampered description",
                "severity": "LOW",
            },
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/incidents/{incident_id}/status",
            headers=other_headers,
            json={"status": "RESOLVED"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/incidents/{incident_id}", headers=other_headers).status_code == 404

    # Owner still sees the untouched incident
    owner_get = client.get(f"/api/v1/incidents/{incident_id}", headers=owner_headers)
    assert owner_get.status_code == 200
    assert owner_get.json()["title"] == "Private billing discrepancy"


def test_incident_deletion(client: TestClient) -> None:
    headers, _ = register_and_login(client, "Delete Tester", "delete@example.com")

    created = client.post(
        "/api/v1/incidents",
        headers=headers,
        json={
            "title": "Temporary alert noise",
            "description": "False positive health check flap.",
            "severity": "LOW",
        },
    ).json()
    incident_id = created["id"]

    del_res = client.delete(f"/api/v1/incidents/{incident_id}", headers=headers)
    assert del_res.status_code == 204

    get_res = client.get(f"/api/v1/incidents/{incident_id}", headers=headers)
    assert get_res.status_code == 404
