const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, maxlength: 5000 },
  customerName: { type: String, required: true },
  customerEmail: { type: String, required: true, lowercase: true },
  category: { type: String, default: 'General' },
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
  sentiment: { type: String, default: 'Neutral' },
  department: { type: String, default: 'General Support' },
  confidence: { type: Number, default: 0 },
  status: { type: String, enum: ['Open', 'In Progress', 'Resolved', 'Closed'], default: 'Open' },
  assignedAgent: { type: String, default: 'Unassigned' },
  slaHours: { type: Number, default: 24 },
  slaDeadline: { type: Date, required: true },
  resolvedAt: Date,
  feedback: { rating: { type: Number, min: 1, max: 5 }, comment: String }
}, { timestamps: true });

module.exports = { Ticket: mongoose.model('Ticket', ticketSchema) };
