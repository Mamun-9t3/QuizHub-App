// /api/auth/register and /api/auth/login
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();
const MIN_PASSWORD_LENGTH = 6;   // same rule as the frontend

function makeToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

// The server checks again, because anyone can bypass browser checks.
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post("/register", async function (req, res) {
  try {
    const { name, email, password } = req.body;

    if (typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ message: "Name must be at least 2 characters." });
    }
    if (typeof email !== "string" || !isValidEmail(email.trim())) {
      return res.status(400).json({ message: "Please enter a valid email." });
    }
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: "Password must be at least " + MIN_PASSWORD_LENGTH + " characters." });
    }

    const exists = await User.findOne({ email: email.trim().toLowerCase() });
    if (exists) {
      return res.status(400).json({ message: "This email is already registered." });
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ message: "Password must be at most 72 bytes." });
    }

    const hashed = await bcrypt.hash(password, 10);          // scramble the password
    const user = await User.create({ name, email, password: hashed });

    res.status(201).json({ token: makeToken(user), user: { name: user.name, role: user.role } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "This email is already registered." });
    res.status(500).json({ message: "Something went wrong on the server." });
  }
});

router.post("/login", async function (req, res) {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your email and password." });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    // same message for both cases, so attackers can't tell which part was wrong
    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ message: "Wrong email or password." });
    }

    res.json({ token: makeToken(user), user: { name: user.name, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: "Something went wrong on the server." });
  }
});

module.exports = router;
