from fastapi.testclient import TestClient


def test_user_registration_success_and_duplicate_conflict(client: TestClient) -> None:
    payload = {
        "full_name": "Alex Rivera",
        "email": "alex@example.com",
        "password": "SecurePassword123!",
    }
    res = client.post("/api/v1/auth/register", json=payload)
    assert res.status_code == 201
    data = res.json()
    assert data["full_name"] == "Alex Rivera"
    assert data["email"] == "alex@example.com"
    assert "id" in data
    assert "password" not in data
    assert "password_hash" not in data

    dup_res = client.post("/api/v1/auth/register", json=payload)
    assert dup_res.status_code == 409


def test_login_with_correct_credentials_and_get_me(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Jordan Lee",
            "email": "Jordan@Example.com",
            "password": "MyPassword99!",
        },
    )

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "jordan@example.com", "password": "MyPassword99!"},
    )
    assert login_res.status_code == 200
    body = login_res.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["email"] == "jordan@example.com"

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["full_name"] == "Jordan Lee"


def test_login_with_incorrect_credentials(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Jordan Lee",
            "email": "jordan@example.com",
            "password": "MyPassword99!",
        },
    )

    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "jordan@example.com", "password": "WrongPassword!"},
    )
    assert wrong_pw.status_code == 401

    wrong_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "MyPassword99!"},
    )
    assert wrong_email.status_code == 401


def test_protected_endpoint_requires_valid_token(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer invalid.jwt.token"},
        ).status_code
        == 401
    )
