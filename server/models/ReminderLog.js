
const mongoose = require("mongoose");

const reminderLogSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    reminderType: {
      type: String,
      enum: ["24_hours", "1_hour", "overdue"],
      required: true,
    },

    channel: {
      type: String,
      enum: ["push", "email"],
      required: true,
    },

    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate reminders for the same task, type and channel.
reminderLogSchema.index(
  { taskId: 1, reminderType: 1, channel: 1 },
  { unique: true }
);

module.exports = mongoose.model("ReminderLog", reminderLogSchema);
