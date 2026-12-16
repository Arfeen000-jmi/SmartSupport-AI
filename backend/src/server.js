require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { Ticket } = require('./models');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000' }));
app.use(express.json({ limit: '1mb' }));
const PORT = process.env.PORT || 5000;
const SECRET = process.env.JWT_SECRET || 'local-development-secret';
const ML_URL = process.env.ML_URL || 'http://127.0.0.1:8000';

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Sign in required' });
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { return res.status(401).json({ message: 'Invalid or expired token' }); }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'SmartSupport API' }));

// Demo identity endpoint. Replace with password hashing + persistent users before production.
app.post('/api/auth/demo', (req, res) => {
  const { name = 'Demo Customer', email = 'customer@example.com', role = 'customer' } = req.body || {};
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email' });
  const safeRole = ['customer', 'agent', 'admin'].includes(role) ? role : 'customer';
  const user = { name: String(name).slice(0, 80), email: String(email).toLowerCase(), role: safeRole };
  const token = jwt.sign(user, SECRET, { expiresIn: '12h' });
  res.json({ token, user });
});

app.post('/api/tickets', auth, async (req, res) => {
  try {
    const { title, description, customerName, customerEmail } = req.body;
    if (!title || title.trim().length < 2 || !description || description.trim().length < 5) {
      return res.status(400).json({ message: 'Title and description are required' });
    }
    const name = customerName || req.user.name;
    const email = customerEmail || req.user.email;
    let prediction;
    try {
      const response = await fetch(`${ML_URL}/predict`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description })
      });
      if (!response.ok) throw new Error('ML service error');
      prediction = await response.json();
    } catch {
      prediction = { category: 'General', priority: 'Medium', sentiment: 'Neutral', department: 'General Support', confidence: 0 };
    }
    const hours = { Critical: 2, High: 4, Medium: 24, Low: 72 }[prediction.priority] || 24;
    const ticket = await Ticket.create({ title, description, customerName: name, customerEmail: email,
      ...prediction, slaHours: hours, slaDeadline: new Date(Date.now() + hours * 3600000) });
    res.status(201).json(ticket);
  } catch (e) { res.status(500).json({ message: 'Could not create ticket', error: e.message }); }
});

app.get('/api/tickets', auth, async (req, res) => {
  try {
    const filter = req.user.role === 'customer' ? { customerEmail: req.user.email } : {};
    const tickets = await Ticket.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json(tickets);
  } catch (e) { res.status(500).json({ message: e.message }); }
});

app.patch('/api/tickets/:id', auth, async (req, res) => {
  try {
    if (!['agent', 'admin'].includes(req.user.role)) return res.status(403).json({ message: 'Agent or admin access required' });
    const allowed = ['status', 'assignedAgent'];
    const update = {};
    for (const key of allowed) if (req.body[key] !== undefined) update[key] = req.body[key];
    if (update.status === 'Resolved' || update.status === 'Closed') update.resolvedAt = new Date();
    const ticket = await Ticket.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    res.json(ticket);
  } catch (e) { res.status(400).json({ message: e.message }); }
});

app.post('/api/tickets/:id/feedback', auth, async (req, res) => {
  try {
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be 1–5' });
    const ticket = await Ticket.findOne({ _id: req.params.id, customerEmail: req.user.email });
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (!['Resolved', 'Closed'].includes(ticket.status)) return res.status(400).json({ message: 'Feedback is available after resolution' });
    ticket.feedback = { rating, comment: String(req.body.comment || '').slice(0, 1000) };
    await ticket.save(); res.json(ticket);
  } catch (e) { res.status(400).json({ message: e.message }); }
});

app.get('/api/analytics', auth, async (req, res) => {
  if (!['agent', 'admin'].includes(req.user.role)) return res.status(403).json({ message: 'Agent or admin access required' });
  try {
    const tickets = await Ticket.find();
    const count = status => tickets.filter(t => t.status === status).length;
    const ratings = tickets.filter(t => t.feedback && t.feedback.rating).map(t => t.feedback.rating);
    const resolved = tickets.filter(t => t.resolvedAt);
    const avgResolutionHours = resolved.length ? resolved.reduce((s, t) => s + (t.resolvedAt - t.createdAt) / 3600000, 0) / resolved.length : 0;
    const overdue = tickets.filter(t => !['Resolved', 'Closed'].includes(t.status) && t.slaDeadline < new Date()).length;
    res.json({ total: tickets.length, open: count('Open'), inProgress: count('In Progress'), resolved: count('Resolved') + count('Closed'), overdue,
      averageRating: ratings.length ? ratings.reduce((a,b) => a+b, 0) / ratings.length : null,
      feedbackCount: ratings.length, averageResolutionHours: Number(avgResolutionHours.toFixed(1)),
      byCategory: tickets.reduce((a,t) => (a[t.category] = (a[t.category] || 0) + 1, a), {}) });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartsupport')
  .then(() => app.listen(PORT, () => console.log(`SmartSupport API listening on ${PORT}`)))
  .catch(err => { console.error('MongoDB connection failed:', err.message); process.exit(1); });
