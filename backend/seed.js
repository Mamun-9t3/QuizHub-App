// Run once:  npm run seed
// Puts your 2 hardcoded quizzes into MongoDB and creates an admin account.
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Quiz = require("./models/Quiz");
const User = require("./models/User");

const quizzes = [
  {
    title: "JavaScript Basics",
    description: "Test your understanding of JavaScript fundamentals.",
    category: "Programming",
    questions: [
      { question: "Which keyword declares a variable that can be reassigned?", options: ["const", "let", "static", "define"], answer: 1 },
      { question: "Which method selects an element by its id?", options: ["getElementById", "getElement", "selectId", "findId"], answer: 0 },
      { question: "Which symbol starts a single-line comment?", options: ["<!--", "//", "#", "/*"], answer: 1 }
    ]
  },
  {
    title: "Data Structures",
    description: "Basic questions about common data structures.",
    category: "Computer Science",
    questions: [
      { question: "Which data structure follows LIFO?", options: ["Queue", "Array", "Stack", "Graph"], answer: 2 },
      { question: "Which structure follows FIFO?", options: ["Stack", "Queue", "Tree", "Heap"], answer: 1 },
      { question: "A linked list node stores data and what else?", options: ["A pointer", "A CSS class", "A password", "A loop"], answer: 0 }
    ]
  }
];

async function seed() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters and at most 72 bytes.");
  }

  const existing = await User.findOne({ email });
  if (existing && existing.role !== "admin") {
    throw new Error("ADMIN_EMAIL is already registered to a student. Choose a different email.");
  }
  if (!existing) {
    await User.create({
      name: "Admin",
      email,
      password: await bcrypt.hash(password, 10),
      role: "admin"
    });
  }

  for (const quiz of quizzes) {
    await Quiz.updateOne({ title: quiz.title }, { $setOnInsert: quiz }, { upsert: true });
  }
  console.log("Sample quizzes and admin account are ready.");
}

if (require.main === module) {
  (async function () {
    try {
      await mongoose.connect(process.env.MONGO_URI);
      await seed();
    } catch (error) {
      console.error("Database initialization failed:", error.name);
      if (!(error.name.startsWith("Mongo"))) console.error(error.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = seed;
