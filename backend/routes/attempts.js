// /api/attempts
const express = require("express");
const Attempt = require("../models/Attempt");
const Quiz = require("../models/Quiz");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// GET /api/attempts/mine -> the logged-in student's history
router.get("/mine", requireAuth, async function (req, res, next) {
  try {
    const attempts = await Attempt.find({ user: req.user.id })
      .populate("quiz", "title")          // replace quiz id with {title}
      .sort({ createdAt: -1 });
    res.json(attempts);
  } catch (error) {
    next(error);
  }
});

// GET /api/attempts/stats -> numbers for the admin dashboard cards
router.get("/stats", requireAdmin, async function (req, res, next) {
  try {
    const totalQuizzes = await Quiz.countDocuments();
    const published = await Quiz.countDocuments({ published: true });
    const attempts = await Attempt.find({ total: { $gt: 0 } }).select("score total");

    let percentSum = 0;
    attempts.forEach(function (a) {
      percentSum += (a.score / a.total) * 100;
    });
    const average = attempts.length === 0 ? 0 : Math.round(percentSum / attempts.length);

    res.json({ totalQuizzes: totalQuizzes, published: published, totalAttempts: attempts.length, averageScore: average });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
