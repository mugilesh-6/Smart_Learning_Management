(function () {
  "use strict";

  document.querySelectorAll(".toggle-password").forEach((button) => {
    button.addEventListener("click", () => {
      const input = button.parentElement.querySelector("input");
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      button.setAttribute("aria-label", visible ? "Hide password" : "Show password");
      button.innerHTML = `<i class="bi ${visible ? "bi-eye-slash" : "bi-eye"}"></i>`;
    });
  });

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    document.getElementById("forgot-password").addEventListener("click", () => {
      SL.notify("Password reset is not configured yet. Please contact your platform administrator.", "warning");
    });
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!loginForm.reportValidity()) return;
      const button = document.getElementById("login-submit");
      const errorBox = document.getElementById("login-error");
      errorBox.classList.add("d-none");
      button.disabled = true;
      button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Signing in…';
      try {
        const result = await SL.request("/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: loginForm.elements.email.value.trim(),
            password: loginForm.elements.password.value
          })
        });
        SL.setToken(result.access_token, document.getElementById("remember").checked);
        sessionStorage.setItem(SL.ROLE_KEY, "learner");
        window.location.href = "dashboard.html";
      } catch (error) {
        errorBox.textContent = error.status === 401
          ? "That email and password combination was not recognized."
          : `${error.message} You can still explore the local learner demo.`;
        errorBox.classList.remove("d-none");
      } finally {
        button.disabled = false;
        button.innerHTML = 'Log in <i class="bi bi-arrow-right ms-1"></i>';
      }
    });
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    SL.request("/roles").then((roles) => {
      const select = document.getElementById("target-role");
      select.innerHTML = '<option value="">Choose a role</option>' + roles.map((role) =>
        `<option value="${SL.escapeHTML(role.role_id)}">${SL.escapeHTML(role.role_name)}</option>`
      ).join("");
    }).catch(() => {
      // The matching sample role options remain available in offline demo mode.
    });
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const errorBox = document.getElementById("register-error");
      const successBox = document.getElementById("register-success");
      errorBox.classList.add("d-none");
      successBox.classList.add("d-none");
      const password = document.getElementById("register-password");
      const confirmation = document.getElementById("confirm-password");
      confirmation.setCustomValidity(password.value === confirmation.value ? "" : "Passwords do not match.");
      if (!registerForm.reportValidity()) return;
      const button = document.getElementById("register-submit");
      button.disabled = true;
      button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating account…';
      const payload = {
        name: registerForm.elements.name.value.trim(),
        email: registerForm.elements.email.value.trim(),
        password: password.value
      };
      const roleId = registerForm.elements.target_role_id.value;
      if (roleId) payload.target_role_id = Number(roleId);
      try {
        const result = await SL.request("/auth/register", { method: "POST", body: JSON.stringify(payload) });
        if (registerForm.elements.phone.value.trim()) {
          localStorage.setItem(`smartlearn.phone.${payload.email.toLowerCase()}`, registerForm.elements.phone.value.trim());
          const demo = SL.demoData();
          demo.learner.phone = registerForm.elements.phone.value.trim();
          SL.saveDemo(demo);
        }
        SL.setToken(result.access_token, false);
        successBox.textContent = "Your account is ready. Taking you to your dashboard…";
        successBox.classList.remove("d-none");
        window.setTimeout(() => { window.location.href = "dashboard.html"; }, 500);
      } catch (error) {
        errorBox.textContent = error.status === 409
          ? "An account with this email already exists. Try logging in instead."
          : `${error.message} Check that the backend is running and try again.`;
        errorBox.classList.remove("d-none");
      } finally {
        button.disabled = false;
        button.innerHTML = 'Create account <i class="bi bi-arrow-right ms-1"></i>';
      }
    });
  }
}());
