$(function () {
  const dashboard = $("#quizList");
  const token = localStorage.getItem("token");

  if (dashboard.length) {
    $.getJSON("/api/quizzes").done(function (quizzes) {
      dashboard.empty();
      if (!quizzes.length) dashboard.text("No published quizzes are available yet.");
      quizzes.forEach(function (quiz) {
        const column = $("<div>").addClass("col");
        const card = $("<article>").addClass("card h-100");
        $("<span>").addClass("status published mb-3").text(quiz.category).appendTo(card);
        $("<h3>").text(quiz.title).appendTo(card);
        $("<p>").text(quiz.description).appendTo(card);
        $("<a>").addClass("button").attr("href", "quiz.html?id=" + encodeURIComponent(quiz._id))
          .text("Take Quiz").appendTo(card);
        dashboard.append(column.append(card));
      });
    }).fail(function () {
      dashboard.text("Could not load quizzes. Refresh the page to try again.");
    });

    if (token) {
      $("#history").removeClass("d-none");
      $.ajax({ url: "/api/attempts/mine", headers: { Authorization: "Bearer " + token } })
        .done(function (attempts) {
          $("#historyStatus").text(attempts.length ? "" : "You haven’t completed a quiz yet.");
          attempts.forEach(function (attempt) {
            const row = $("<tr>");
            $("<td>").text(attempt.quiz ? attempt.quiz.title : "Deleted quiz").appendTo(row);
            $("<td>").text(attempt.score + "/" + attempt.total).appendTo(row);
            $("<td>").text(new Date(attempt.createdAt).toLocaleDateString()).appendTo(row);
            $("#historyRows").append(row);
          });
          $("#historyTable").toggleClass("d-none", attempts.length === 0);
        }).fail(function (xhr) {
          $("#historyStatus").text(xhr.status === 401 ? "Sign in again to see your results." : "Could not load your attempts.");
        });
    }
  }

  const title = $("#quizTitle");
  if (title.length) {
    const id = new URLSearchParams(location.search).get("id");
    const endpoint = "/api/quizzes/" + encodeURIComponent(id || "");
    const panel = $(".quiz-card");
    const status = $("#quizStatus");
    const options = $("#options");
    const prev = $("#prevBtn");
    const next = $("#nextBtn");
    const submit = $("#submitBtn");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let quiz;
    let current = 0;
    let answers;
    let submitting = false;

    function renderQuestion() {
      const question = quiz.questions[current];
      const last = current === quiz.questions.length - 1;
      $("#qCount").text("Question " + (current + 1) + " of " + quiz.questions.length);
      updateProgress();
      $("#qText").text(question.question);
      options.empty();
      question.options.forEach(function (text, index) {
        $("<button>", { type: "button", class: "option", "data-index": index })
          .text(text).appendTo(options);
      });
      renderSelection();
      prev.prop("disabled", current === 0);
      next.toggleClass("hidden", last);
      submit.toggleClass("hidden", !last);
    }

    function renderSelection() {
      options.find("button").each(function (index) {
        const selected = answers[current] === index;
        $(this).toggleClass("selected", selected).attr("aria-pressed", selected);
      });
    }

    function move(offset) {
      if (submitting) return;
      current += offset;
      renderQuestion();
      $("#qText").trigger("focus");
      if (!reducedMotion.matches) $("#questionContent").stop(true).css("opacity", .55).animate({ opacity: 1 }, 180);
    }

    options.on("click", "button", function () {
      if (submitting) return;
      answers[current] = Number(this.dataset.index);
      renderSelection();
      updateProgress();
    });

    function updateProgress() {
      const answered = answers.filter(function (answer) { return answer !== null; }).length;
      $("#quizProgress").attr("aria-valuenow", answered).find(".progress-bar")
        .css("width", (answered / answers.length * 100) + "%");
    }

    prev.on("click", function () { move(-1); });
    next.on("click", function () { move(1); });
    submit.on("click", function () {
      if (submitting) return;
      if (answers.includes(null) && !window.confirm("Submit with unanswered questions?")) return;
      submitting = true;
      submit.prop("disabled", true);
      status.text("Submitting answers…");

      $.ajax({
        url: endpoint + "/submit",
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        contentType: "application/json",
        data: JSON.stringify({ answers: answers, updatedAt: quiz.updatedAt })
      }).done(function (result) {
        sessionStorage.setItem("quizResult", JSON.stringify(result));
        location.href = "result.html";
      }).fail(function (xhr) {
        status.text(xhr.status === 401 ? "Your session expired. Sign in again to submit." :
          xhr.responseJSON?.message || "Submission failed. Try again.");
        if (xhr.status === 401) $("<a>").addClass("ms-2").attr("href", "../login.html").text("Sign in").appendTo(status);
        submitting = false;
        submit.prop("disabled", false);
      });
    });

    if (!token) {
      status.text("Sign in before starting a quiz. ");
      $("<a>").attr("href", "../login.html").text("Sign in").appendTo(status);
    } else if (!id) {
      status.text("Choose a quiz from the student dashboard.");
    } else {
      $.getJSON(endpoint).done(function (data) {
        if (!data.questions.length) {
          status.text("This quiz has no questions.");
          return;
        }
        quiz = data;
        answers = Array(quiz.questions.length).fill(null);
        title.text(quiz.title);
        $("#quizProgress").attr("aria-valuemax", answers.length);
        status.empty();
        panel.removeClass("d-none");
        renderQuestion();
      }).fail(function (xhr) {
        status.text(xhr.status === 404 ? "This quiz is unavailable." : "Could not load the quiz. Refresh to try again.");
      });
    }
  }

  const resultBox = $("#resultBox");
  if (resultBox.length) {
    const result = JSON.parse(sessionStorage.getItem("quizResult") || "null");
    if (result && Number.isInteger(result.score) && result.total > 0) {
      $("<h1>").text("Quiz complete").appendTo(resultBox);
      $("<div>").addClass("result-score").text(result.score + "/" + result.total).appendTo(resultBox);
      $("<h2>").text(Math.round(result.score / result.total * 100) + "%").appendTo(resultBox);
    } else {
      $("<h1>").addClass("mb-4").text("Complete a quiz to see your score").appendTo(resultBox);
    }
    $("<a>").addClass("button").attr("href", "dashboard.html").text("Back to quizzes").appendTo(resultBox);
  }
});
