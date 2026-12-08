import { apiRequest, clearSession, getToken, setSession } from "/static/js/api.js";

function showAlert(element, message, type = "error") {
  element.textContent = message;
  element.className = `alert alert-${type}`;
}

function clearAlert(element) {
  element.textContent = "";
  element.className = "alert hidden";
}

async function redirectIfAlreadyAuthenticated() {
  const token = getToken();
  if (!token) return;
  try {
    await apiRequest("/api/v1/auth/me", { method: "GET" });
    window.location.href = "/dashboard";
  } catch {
    clearSession();
  }
}

function initLoginPage() {
  const form = document.getElementById("login-form");
  const alertBox = document.getElementById("auth-alert");
  const submitBtn = document.getElementById("login-submit");

  const params = new URLSearchParams(window.location.search);
  if (params.get("registered") === "1") {
    showAlert(alertBox, "Account created! You can now sign in.", "success");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAlert(alertBox);

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";

    try {
      const data = await apiRequest("/api/v1/auth/login", {
        method: "POST",
        auth: false,
        body: { email, password },
      });
      setSession(data.access_token, data.user);
      window.location.href = "/dashboard";
    } catch (error) {
      showAlert(alertBox, error.message, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign in";
    }
  });
}

function initRegisterPage() {
  const form = document.getElementById("register-form");
  const alertBox = document.getElementById("auth-alert");
  const submitBtn = document.getElementById("register-submit");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAlert(alertBox);

    const full_name = document.getElementById("full_name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    submitBtn.disabled = true;
    submitBtn.textContent = "Creating account...";

    try {
      await apiRequest("/api/v1/auth/register", {
        method: "POST",
        auth: false,
        body: { full_name, email, password },
      });
      window.location.href = "/?registered=1";
    } catch (error) {
      showAlert(alertBox, error.message, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Create account";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  redirectIfAlreadyAuthenticated();

  if (document.getElementById("login-form")) {
    initLoginPage();
  }
  if (document.getElementById("register-form")) {
    initRegisterPage();
  }
});
