// server.js
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');

const app = express();

// --- Middlewares ---
app.use(express.json()); // parse application/json
app.use(express.urlencoded({ extended: true })); // parse application/x-www-form-urlencoded

// Serve static frontend files (index.html, style.css, script.js, ...)
app.use(express.static(path.join(__dirname, '../templates')));

// CORS (adjust origin in production)
app.use(cors({
  origin: true,
  credentials: true
}));

// Session middleware
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24, // 1 day
    httpOnly: true,
  }
}));

// --- MongoDB connection ---
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pcb_inspector';
mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

// --- Schemas & Models ---
const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true },
  passwordHash: { type: String, required: true }
});
const User = mongoose.model('User', userSchema);

const defectSchema = new mongoose.Schema({
  imageId: String,
  processedImageUrl: String,
  defects: [
    {
      className: String,
      confidence: Number,
      box: [Number],
    }
  ],
  defectCount: Number,
  createdAt: { type: Date, default: Date.now }
});
const Defect = mongoose.model('Defect', defectSchema);

const feedbackSchema = new mongoose.Schema({
  imageId: String,
  feedback: String,
  createdAt: { type: Date, default: Date.now }
});
const Feedback = mongoose.model('Feedback', feedbackSchema);

// --- Routes ---

// Simple health check
app.get('/ping', (req, res) => res.json({ message: 'pong' }));

// POST: Save prediction
app.post('/save-prediction', async (req, res) => {
  try {
    const { imageId, processedImageUrl, defects, defectCount } = req.body;

    if (!processedImageUrl) {
      return res.status(400).json({ message: 'processedImageUrl is required' });
    }

    const prediction = new Defect({
      imageId: imageId || '',
      processedImageUrl,
      defects: Array.isArray(defects) ? defects : [],
      defectCount: typeof defectCount === 'number' ? defectCount : (Array.isArray(defects) ? defects.length : 0)
    });

    await prediction.save();
    res.status(201).json({ message: 'Prediction saved successfully', prediction });
  } catch (error) {
    console.error('Error saving prediction:', error);
    res.status(500).json({ message: 'Failed to save prediction', error: error.message });
  }
});

// POST: Save feedback
app.post('/save-feedback', async (req, res) => {
  try {
    const { imageId, feedback } = req.body;
    if (!feedback || typeof feedback !== 'string') {
      return res.status(400).json({ message: 'Feedback text is required' });
    }
    const newFeedback = new Feedback({ imageId: imageId || '', feedback });
    await newFeedback.save();
    res.status(201).json({ message: 'Feedback saved successfully', feedback: newFeedback });
  } catch (error) {
    console.error('Error saving feedback:', error);
    res.status(500).json({ message: 'Failed to save feedback', error: error.message });
  }
});

// GET: All predictions
app.get('/predictions', async (req, res) => {
  try {
    const results = await Defect.find().sort({ createdAt: -1 });
    res.json(results);
  } catch (err) {
    console.error('Error retrieving predictions:', err);
    res.status(500).json({ message: "Error retrieving predictions" });
  }
});

// GET: All feedbacks (optional)
app.get('/feedbacks', async (req, res) => {
  try {
    const results = await Feedback.find().sort({ createdAt: -1 });
    res.json(results);
  } catch (err) {
    console.error('Error retrieving feedbacks:', err);
    res.status(500).json({ message: "Error retrieving feedbacks" });
  }
});

// POST: Login route (example)
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password)
    return res.status(400).json({ message: 'Username and password required' });

  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: 'Invalid username or password' });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(401).json({ message: 'Invalid username or password' });

    req.session.userId = user._id;
    req.session.username = user.username;

    res.json({ message: 'Login successful', redirect: '/index.html' });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Optional auth middleware
function requireLogin(req, res, next) {
  if (req.session && req.session.userId) {
    next();
  } else {
    res.status(401).json({ message: 'Unauthorized. Please log in.' });
  }
}

// Serve index.html at root (if static doesn't already)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'templates', 'index.html'));
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
