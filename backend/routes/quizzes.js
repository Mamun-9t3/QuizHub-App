// /api/quizzes
const express = require("express");
const mongoose = require("mongoose");
const Quiz = require("../models/Quiz");
const Attempt = require("../models/Attempt");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.param("id", function (req, res, next, id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(404).json({ message: "Quiz not found." });
  }
  next();
});

// GET /api/quizzes  -> list of published quizzes (no questions)
router.get("/", async function (req, res, next) {
  try {
    const quizzes = await Quiz.find({ published: true }).select("title description category duration");
    res.json(quizzes);
  } catch (error) {
    next(error);
  }
});

// GET /api/quizzes/admin/all  -> every quiz (drafts too) for the admin list
// NOTE: must stay ABOVE "/:id", otherwise "admin" would be read as an id.
router.get("/admin/all", requireAdmin, async function (req, res, next) {
  try {
    const quizzes = await Quiz.find().sort({ createdAt: -1 });
    const list = quizzes.map(function (q) {
      return {
        _id: q._id,
        title: q.title,
        category: q.category,
        duration: q.duration,
        published: q.published,
        questionCount: q.questions.length
      };
    });
    res.json(list);
  } catch (error) {
    next(error);
  }
});

// PATCH /api/quizzes/:id/publish  -> flip Published <-> Draft
router.patch("/:id/publish", requireAdmin, async function (req, res, next) {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }
    quiz.published = !quiz.published;
    await quiz.save();
    res.json({ published: quiz.published });
  } catch (err) {
    res.status(400).json({ message: "Could not update quiz." });
  }
});

// DELETE /api/quizzes/:id  -> remove a quiz and its attempts
router.delete("/:id", requireAdmin, async function (req, res, next) {
  try {
    await Quiz.findByIdAndDelete(req.params.id);
    await Attempt.deleteMany({ quiz: req.params.id });
    res.json({ message: "Deleted." });
  } catch (err) {
    res.status(400).json({ message: "Could not delete quiz." });
  }
});

// GET /api/quizzes/:id  -> one quiz WITHOUT the correct answers
router.get("/:id", async function (req, res, next) {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, published: true });
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const questions = quiz.questions.map(function (q) {
      return { question: q.question, options: q.options };   // answer left out on purpose
    });

    res.json({ _id: quiz._id, title: quiz.title, description: quiz.description, updatedAt: quiz.updatedAt, questions: questions });
  } catch (err) {
    next(err);
  }
});

// POST /api/quizzes/:id/submit  -> server marks the quiz and saves the attempt
router.post("/:id/submit", requireAuth, async function (req, res, next) {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, published: true });
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }

    const { answers, updatedAt } = req.body;
    if (updatedAt !== undefined && updatedAt !== quiz.updatedAt?.toISOString()) {
      return res.status(409).json({ message: "This quiz changed while you were taking it. Reload the page to start the updated quiz." });
    }
    if (quiz.questions.length === 0 || !Array.isArray(answers) ||
        answers.length > quiz.questions.length || answers.some(function (answer, index) {
          return answer !== null && (!Number.isInteger(answer) || answer < 0 || answer >= quiz.questions[index].options.length);
        })) {
      return res.status(400).json({ message: "Invalid quiz answers." });
    }
    let score = 0;

    for (let i = 0; i < quiz.questions.length; i++) {
      if (answers[i] === quiz.questions[i].answer) {
        score++;
      }
    }

    await Attempt.create({ user: req.user.id, quiz: quiz._id, score: score, total: quiz.questions.length });

    res.json({ score: score, total: quiz.questions.length });
  } catch (err) {
    res.status(500).json({ message: "Could not submit the quiz." });
  }
});

router.get("/admin/:id", requireAdmin, async function (req, res, next) {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: "Quiz not found." });
    res.json(quiz);
  } catch (err) {
    next(err);
  }
});

async function saveQuiz(req, res, next) {
  try {
    const { title, description, category, duration, published, questions } = req.body;
    const validQuestions = Array.isArray(questions) && questions.length > 0 &&
      questions.every(function (item) {
        return item && typeof item.question === "string" && item.question.trim() &&
          Array.isArray(item.options) && item.options.length >= 2 &&
          item.options.every(function (option) { return typeof option === "string" && option.trim(); }) &&
          Number.isInteger(item.answer) && item.answer >= 0 && item.answer < item.options.length;
      });
    if (typeof title !== "string" || !title.trim() || !validQuestions ||
        (duration !== undefined && (!Number.isInteger(duration) || duration < 1))) {
      return res.status(400).json({ message: "Enter a title, valid questions and a positive duration in minutes." });
    }
    const details = { title, description, category, duration, published, questions };
    if (!req.params.id) return res.status(201).json(await Quiz.create(details));

    const { updatedAt } = req.body;
    if (updatedAt !== null && (typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt)))) {
      return res.status(400).json({ message: "Reload the quiz before saving." });
    }

    const quiz = await Quiz.findOneAndUpdate(
      { _id: req.params.id, updatedAt: updatedAt === null ? null : new Date(updatedAt) },
      { $set: details },
      { new: true, runValidators: true }
    );
    if (!quiz) return res.status(409).json({ message: "This quiz changed or was deleted. Reload before editing again." });
    res.json(quiz);
  } catch (err) {
    if (err.name === "ValidationError") return res.status(400).json({ message: "Invalid quiz data." });
    next(err);
  }
}

router.post("/", requireAdmin, saveQuiz);
router.put("/admin/:id", requireAdmin, saveQuiz);

module.exports = router;
