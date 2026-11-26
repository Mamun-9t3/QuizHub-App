// server.js - starts the app, connects to MongoDB, wires up the routes
require("dotenv").config();            // reads values from the .env file
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const app = express();

app.disable("x-powered-by");
app.use(function (req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data:",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'"
    ].join("; ")
  });
  next();
});

app.get("/healthz", function (req, res) {
  const ready = mongoose.connection.readyState === 1;
  res.set("Cache-Control", "no-store").status(ready ? 200 : 503).json({ ready });
});

app.use("/api", function (req, res, next) {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json());

// API routes (all start with /api)
app.use("/api/auth", require("./routes/auth"));
app.use("/api/quizzes", require("./routes/quizzes"));
app.use("/api/attempts", require("./routes/attempts"));

app.use("/api", function (req, res) {
  res.status(404).json({ message: "API route not found." });
});
app.use("/api", function (error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON." });
  if (error.type === "entity.too.large") return res.status(413).json({ message: "Request is too large." });
  console.error("API error:", req.method, error.name);
  res.status(500).json({ message: "Something went wrong on the server." });
});

// Serve the frontend folder, so the site and API share one address
app.use(express.static(path.join(__dirname, "..", "frontend")));

const PORT = Number(process.env.PORT || 3000);

if (!process.env.MONGO_URI || !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === "change-this-to-any-long-random-text") {
  console.error("Set MONGO_URI and a unique JWT_SECRET in backend/.env.");
  process.exit(1);
}

async function start() {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 12000 });

  if (process.env.BOOTSTRAP_DEMO === "true") {
    await require("./seed")();
  }

  const server = app.listen(PORT, "0.0.0.0", function () {
    console.log("QuizHub listening on port " + PORT);
  });

  server.once("error", function (error) {
    console.error("Could not start HTTP server:", error.code);
    mongoose.disconnect().finally(function () { process.exit(1); });
  });

  function stop() {
    const deadline = setTimeout(function () { process.exit(1); }, 10000);
    deadline.unref();
    server.close(function () {
      mongoose.disconnect().then(function () {
        clearTimeout(deadline);
      }).catch(function () { process.exit(1); });
    });
  }

  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}

start().catch(async function (error) {
  console.error("QuizHub startup failed:", error.name);
  if (!error.name.startsWith("Mongo")) console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
