// admin.js - admin dashboard and create-quiz page
var API = "/api";
var token = localStorage.getItem("token");

// Only admins may be here. (The server checks too - this just redirects nicely.)
if (token === null || localStorage.getItem("role") !== "admin") {
  alert("Admin login required.");
  window.location.href = "../login.html";
}

// Safely show text that came from the database
function escapeHtml(text) {
  var div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// fetch() with the login token attached
function adminFetch(url, options) {
  options = options || {};
  options.headers = { "Content-Type": "application/json", "Authorization": "Bearer " + token };
  return fetch(API + url, options).then(function (response) {
    return response.json().then(function (body) {
      if (response.status === 401) {
        ["token", "role", "userName"].forEach(function (key) { localStorage.removeItem(key); });
        window.location.href = "../login.html";
      }
      return { ok: response.ok, body: body };
    });
  }).catch(function () {
    return { ok: false, body: { message: "Cannot reach the server. Try again." } };
  });
}

// ---------- DASHBOARD ----------
var adminList = document.getElementById("adminList");

if (adminList !== null) {
  function loadStats() {
    adminFetch("/attempts/stats").then(function (r) {
      if (!r.ok) { return; }
      document.getElementById("statTotal").textContent = r.body.totalQuizzes;
      document.getElementById("statPublished").textContent = r.body.published;
      document.getElementById("statAttempts").textContent = r.body.totalAttempts;
      document.getElementById("statAverage").textContent = r.body.averageScore + "%";
    });
  }

  function loadQuizzes() {
    adminFetch("/quizzes/admin/all").then(function (r) {
      if (!r.ok) { adminList.textContent = r.body.message; return; }

      adminList.innerHTML = "";

      if (r.body.length === 0) {
        adminList.innerHTML = '<div class="empty">No quizzes yet. Create your first one.</div>';
        return;
      }

      for (var i = 0; i < r.body.length; i++) {
        var q = r.body[i];
        var statusClass = q.published ? "status published" : "status";
        var statusText = q.published ? "Published" : "Draft";
        var toggleText = q.published ? "Unpublish" : "Publish";

        adminList.innerHTML +=
          '<div class="admin-row">' +
            '<div><span class="' + statusClass + '">' + statusText + '</span>' +
            '<h3>' + escapeHtml(q.title) + '</h3>' +
            '<p class="muted">' + escapeHtml(q.category) + ' · ' + q.questionCount + ' questions · ' + q.duration + ' minutes</p></div>' +
            '<div class="admin-actions">' +
              '<a class="button secondary" href="create-quiz.html?id=' + encodeURIComponent(q._id) + '">Edit</a>' +
              '<button class="button secondary" data-action="toggle" data-id="' + q._id + '">' + toggleText + '</button>' +
              '<button class="button danger" data-action="delete" data-id="' + q._id + '">Delete</button>' +
            '</div>' +
          '</div>';
      }
    });
  }

  // one click listener for all the buttons in the list
  adminList.addEventListener("click", function (event) {
    var action = event.target.getAttribute("data-action");
    var id = event.target.getAttribute("data-id");

    if (action === "toggle") {
      event.target.disabled = true;
      adminFetch("/quizzes/" + id + "/publish", { method: "PATCH" }).then(function (result) {
        event.target.disabled = false;
        if (!result.ok) { alert(result.body.message); return; }
        loadQuizzes();
        loadStats();
      });
    }

    if (action === "delete") {
      if (!confirm("Delete this quiz and all its attempts?")) { return; }
      event.target.disabled = true;
      adminFetch("/quizzes/" + id, { method: "DELETE" }).then(function (result) {
        event.target.disabled = false;
        if (!result.ok) { alert(result.body.message); return; }
        loadQuizzes();
        loadStats();
      });
    }
  });

  loadStats();
  loadQuizzes();
}

// ---------- CREATE QUIZ ----------
var questionList = document.getElementById("questionList");

if (questionList !== null) {
  var editId = new URLSearchParams(window.location.search).get("id");
  var revision = null;

  function numberQuestions() {
    questionList.querySelectorAll("h3").forEach(function (heading, index) {
      heading.textContent = "Question " + (index + 1);
    });
  }

  function addQuestion(question) {
    var block = document.createElement("div");
    block.className = "question-item";
    block.innerHTML = '<h3></h3><input class="q-text" placeholder="Question text" aria-label="Question text">' +
      '<div class="q-options"></div><label>Correct option <select class="q-answer"></select></label>' +
      '<button type="button" class="button secondary remove-question">Remove Question</button>';
    block.querySelector(".q-text").value = question.question;
    var options = block.querySelector(".q-options");
    var answer = block.querySelector(".q-answer");
    question.options.forEach(function (value, index) {
      var label = "Option " + (index + 1);
      var input = document.createElement("input");
      input.className = "q-opt";
      input.placeholder = label;
      input.setAttribute("aria-label", label);
      input.value = value;
      options.appendChild(input);
      answer.add(new Option(label, index));
    });
    answer.value = question.answer;
    block.querySelector(".remove-question").addEventListener("click", function () {
      block.remove();
      numberQuestions();
    });
    questionList.appendChild(block);
    numberQuestions();
  }

  function addBlankQuestion() {
    addQuestion({ question: "", options: ["", "", "", ""], answer: 0 });
  }

  function setMessage(text, ok) {
    var message = document.getElementById("formMessage");
    message.textContent = text;
    message.className = ok ? "message" : "message fail";
  }

  var addButton = document.getElementById("addQuestionBtn");
  addButton.addEventListener("click", addBlankQuestion);

  var saveButton = document.getElementById("saveQuizBtn");
  saveButton.addEventListener("click", function () {
    var title = document.getElementById("quizTitleInput").value.trim();
    var blocks = questionList.querySelectorAll(".question-item");
    var questions = [];

    if (title === "") {
      setMessage("Please enter a quiz title.", false);
      return;
    }

    for (var i = 0; i < blocks.length; i++) {
      var text = blocks[i].querySelector(".q-text").value.trim();
      var optionInputs = blocks[i].querySelectorAll(".q-opt");
      var options = [];

      for (var j = 0; j < optionInputs.length; j++) {
        options.push(optionInputs[j].value.trim());
      }

      if (text === "" || options.indexOf("") !== -1) {
        setMessage("Question " + (i + 1) + " needs text and a value for each option.", false);
        return;
      }

      questions.push({
        question: text,
        options: options,
        answer: Number(blocks[i].querySelector(".q-answer").value)
      });
    }

    if (questions.length === 0) {
      setMessage("Add at least one question.", false);
      return;
    }

    saveButton.disabled = true;
    adminFetch(editId ? "/quizzes/admin/" + encodeURIComponent(editId) : "/quizzes", {
      method: editId ? "PUT" : "POST",
      body: JSON.stringify({
        title: title,
        updatedAt: revision,
        category: document.getElementById("categoryInput").value.trim() || "General",
        description: document.getElementById("descriptionInput").value.trim(),
        duration: Number(document.getElementById("durationInput").value) || 10,
        published: document.getElementById("publishInput").checked,
        questions: questions
      })
    }).then(function (r) {
      if (!r.ok) {
        saveButton.disabled = false;
        setMessage(r.body.message, false);
        return;
      }
      window.location.href = "dashboard.html";
    });
  });

  if (editId) {
    document.title = "Edit Quiz | QuizHub";
    document.getElementById("quizFormHeading").textContent = "Edit Quiz";
    document.getElementById("publishLabel").textContent = "Published";
    saveButton.textContent = "Save Changes";
    saveButton.disabled = true;
    addButton.disabled = true;
    setMessage("Loading quiz…", true);

    adminFetch("/quizzes/admin/" + encodeURIComponent(editId)).then(function (result) {
      if (!result.ok) {
        setMessage(result.body.message, false);
        return;
      }
      var quiz = result.body;
      revision = quiz.updatedAt || null;
      document.getElementById("quizTitleInput").value = quiz.title;
      document.getElementById("categoryInput").value = quiz.category || "";
      document.getElementById("descriptionInput").value = quiz.description || "";
      document.getElementById("durationInput").value = quiz.duration || 10;
      document.getElementById("publishInput").checked = quiz.published;
      quiz.questions.forEach(addQuestion);
      saveButton.disabled = false;
      addButton.disabled = false;
      setMessage("", true);
    });
  } else {
    addBlankQuestion();
  }
}
