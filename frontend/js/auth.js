var MIN_PASSWORD_LENGTH = 6;

function showError(inputId, errorId, text) {
  var input = document.getElementById(inputId);
  var error = document.getElementById(errorId);

  error.textContent = text;

  if (text === "") {
    input.classList.remove("invalid");
  } else {
    input.classList.add("invalid");
  }
}

function isValidEmail(email) {
  // something@something.something with no spaces
  var pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return pattern.test(email);
}

function checkEmail() {
  var email = document.getElementById("email").value.trim();

  if (email === "") {
    showError("email", "emailError", "Please enter your email.");
    return false;
  }

  if (!isValidEmail(email)) {
    showError("email", "emailError", "Please enter a valid email, like name@example.com.");
    return false;
  }

  showError("email", "emailError", "");
  return true;
}

function checkPassword() {
  var password = document.getElementById("password").value;

  if (password === "") {
    showError("password", "passwordError", "Please enter your password.");
    return false;
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    showError("password", "passwordError", "Password must be at least " + MIN_PASSWORD_LENGTH + " characters. You entered " + password.length + ".");
    return false;
  }

  showError("password", "passwordError", "");
  return true;
}

function setMessage(text, ok) {
  var message = document.getElementById("formMessage");
  message.textContent = text;

  if (ok) {
    message.classList.remove("fail");
  } else {
    message.classList.add("fail");
  }
}

// NEW: send data to the backend, save the login token, go to the dashboard
function sendToServer(url, data) {
  var submit = document.querySelector("form button[type=submit], form button:not([type])");
  if (submit) submit.disabled = true;
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  })
    .then(function (response) {
      return response.json().then(function (body) {
        return { ok: response.ok, body: body };
      });
    })
    .then(function (result) {
      if (!result.ok) {
        setMessage(result.body.message, false);
        return;
      }

      localStorage.setItem("token", result.body.token);
      localStorage.setItem("userName", result.body.user.name);
      localStorage.setItem("role", result.body.user.role);

      if (result.body.user.role === "admin") {
        window.location.href = "admin/dashboard.html";
      } else {
        window.location.href = "student/dashboard.html";
      }
    })
    .catch(function () {
      setMessage("Cannot reach the server. Is it running?", false);
    })
    .finally(function () { if (submit) submit.disabled = false; });
}

var loginForm = document.getElementById("loginForm");

if (loginForm !== null) {
  loginForm.addEventListener("submit", function(event) {
    event.preventDefault();

    var emailOk = checkEmail();
    var passwordOk = checkPassword();

    if (!emailOk || !passwordOk) {
      setMessage("Please fix the errors above.", false);
      return;
    }

    sendToServer("/api/auth/login", {
      email: document.getElementById("email").value.trim(),
      password: document.getElementById("password").value
    });
  });
}

var registerForm = document.getElementById("registerForm");

if (registerForm !== null) {
  function checkName() {
    var name = document.getElementById("fullName").value.trim();

    if (name === "") {
      showError("fullName", "nameError", "Please enter your full name.");
      return false;
    }

    if (name.length < 2) {
      showError("fullName", "nameError", "Name must be at least 2 characters.");
      return false;
    }

    showError("fullName", "nameError", "");
    return true;
  }

  function checkConfirm() {
    var password = document.getElementById("password").value;
    var confirm = document.getElementById("confirmPassword").value;

    if (confirm === "") {
      showError("confirmPassword", "confirmError", "Please confirm your password.");
      return false;
    }

    if (confirm !== password) {
      showError("confirmPassword", "confirmError", "Passwords do not match.");
      return false;
    }

    showError("confirmPassword", "confirmError", "");
    return true;
  }

  registerForm.addEventListener("submit", function(event) {
    event.preventDefault();

    var nameOk = checkName();
    var emailOk = checkEmail();
    var passwordOk = checkPassword();
    var confirmOk = checkConfirm();

    if (!nameOk || !emailOk || !passwordOk || !confirmOk) {
      setMessage("Please fix the errors above.", false);
      return;
    }

    sendToServer("/api/auth/register", {
      name: document.getElementById("fullName").value.trim(),
      email: document.getElementById("email").value.trim(),
      password: document.getElementById("password").value
    });
  });
}
