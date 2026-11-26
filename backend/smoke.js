const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

const base = process.env.QUIZHUB_URL || "http://127.0.0.1:3000";

async function request(path, { method = "GET", token, body, status = 200 } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(new URL(path, base), {
    method,
    headers,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(12000)
  });
  assert.equal(response.status, status, method + " " + path);
  return response.headers.get("content-type").includes("application/json") ? response.json() : response.text();
}

async function run() {
  assert.deepEqual(await request("/healthz"), { ready: true });
  assert.match(await request("/"), /QuizHub/);
  assert.match(await request("/student/quiz.html"), /quizProgress/);
  assert.match(await request("/js/student.js"), /renderQuestion/);

  const email = randomUUID() + "@example.com";
  const password = "smoke-" + randomUUID();
  await request("/api/auth/register", { method: "POST", status: 201, body: { name: "Smoke Student", email, password } });
  const { token } = await request("/api/auth/login", { method: "POST", body: { email, password } });
  const quizzes = await request("/api/quizzes");
  const quiz = quizzes.find(function (item) { return item.title === "JavaScript Basics"; });
  assert.ok(quiz, "Expected the seeded JavaScript Basics quiz");
  const path = "/api/quizzes/" + quiz._id;
  const detail = await request(path);
  assert.equal(detail.questions.length, 3);
  assert.ok(detail.questions.every(function (question) { return !("answer" in question); }));
  await request(path + "/submit", { method: "POST", status: 401, body: { answers: [] } });
  const result = await request(path + "/submit", { method: "POST", token, body: { answers: [1, 0, 1] } });
  assert.deepEqual(result, { score: 3, total: 3 });
  const attempts = await request("/api/attempts/mine", { token });
  assert.equal(attempts[0].quiz._id, quiz._id);
  assert.equal(attempts[0].score, 3);
  await request("/api/quizzes/admin/all", { token, status: 403 });

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const admin = await request("/api/auth/login", {
      method: "POST",
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
    });
    assert.equal(admin.user.role, "admin");
    const allQuizzes = await request("/api/quizzes/admin/all", { token: admin.token });
    assert.ok(allQuizzes.some(function (item) { return item._id === quiz._id; }));

    const draft = await request("/api/quizzes", {
      method: "POST",
      token: admin.token,
      status: 201,
      body: {
        title: "Smoke draft " + randomUUID(),
        published: false,
        questions: [{ question: "Two plus two?", options: ["Three", "Four"], answer: 1 }]
      }
    });
    const draftPath = "/api/quizzes/" + draft._id;
    try {
      await request(draftPath, { status: 404 });
      assert.equal((await request(draftPath + "/publish", { method: "PATCH", token: admin.token })).published, true);
      const editPath = "/api/quizzes/admin/" + draft._id;
      await request(editPath, { token, status: 403 });
      const before = await request(draftPath);
      await request(draftPath + "/submit", { method: "POST", token, body: { answers: [1] } });
      const original = await request(editPath, { token: admin.token });
      const updated = { ...original, title: "Edited " + original.title, questions: [{ ...original.questions[0], answer: 0 }] };
      await request(editPath, { method: "PUT", token, body: updated, status: 403 });
      await request(editPath, { method: "PUT", token: admin.token, body: updated });
      assert.equal((await request(draftPath)).title, updated.title);
      await request(editPath, { method: "PUT", token: admin.token, body: updated, status: 409 });
      await request(draftPath + "/submit", { method: "POST", token, status: 409, body: { answers: [1], updatedAt: before.updatedAt } });
      const history = await request("/api/attempts/mine", { token });
      assert.ok(history.some((attempt) => attempt.quiz._id === draft._id && attempt.score === 1));
    } finally {
      await request(draftPath, { method: "DELETE", token: admin.token });
    }
  }
  console.log("QuizHub HTTP smoke check passed.");
}

run().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
