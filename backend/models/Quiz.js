// A quiz with its questions inside it.
// "answer" is the index of the correct option (0 = first option), same as student.js had.
const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  options: { type: [String], required: true },
  answer: { type: Number, required: true }
});

const quizSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  category: { type: String, default: "General" },
  duration: { type: Number, default: 10 },       // minutes
  published: { type: Boolean, default: true },
  questions: [questionSchema]
}, { timestamps: true });

module.exports = mongoose.model("Quiz", quizSchema);
