
const cron = require("node-cron");

const Task = require("../models/Task");
const User = require("../models/User");
const ReminderLog = require("../models/ReminderLog");

const { sendDeadlineEmail } = require("../services/emailService");
const { sendPushNotification } = require("../services/pushService");

// Check whether a reminder has already been sent
const alreadySent = async (taskId, reminderType, channel) => {
  return ReminderLog.exists({
    taskId,
    reminderType,
    channel,
  });
};

// Save reminder record
const saveReminder = async (taskId, userId, reminderType, channel) => {
  try {
    await ReminderLog.create({
      taskId,
      userId,
      reminderType,
      channel,
    });

    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
};

// Send push notification to all registered devices
const sendTaskPush = async (user, task, reminderType) => {
  for (const subscription of user.pushSubscriptions || []) {
    const success = await sendPushNotification(subscription, {
      title: "TaskFlow Deadline Reminder",
      body: `${task.title} ${
        reminderType === "overdue"
          ? "is overdue!"
          : "has an upcoming deadline."
      }`,
      url: "/dashboard",
    });

    if (success === false) {
      user.pushSubscriptions = user.pushSubscriptions.filter(
        (item) => item.endpoint !== subscription.endpoint
      );

      await user.save();
    }
  }
};

// Process one reminder type
const processReminder = async (task, user, reminderType) => {
  // Push notification
  if (!(await alreadySent(task._id, reminderType, "push"))) {
    await sendTaskPush(user, task, reminderType);
    await saveReminder(task._id, user._id, reminderType, "push");
  }

  // Email notification
  if (
    user.email &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    !(await alreadySent(task._id, reminderType, "email"))
  ) {
    await sendDeadlineEmail(user.email, task);
    await saveReminder(task._id, user._id, reminderType, "email");
  }
};

// Check tasks every minute
const checkDeadlines = async () => {
  try {
    const now = new Date();

    const tasks = await Task.find({
      deadline: { $ne: null },
      status: { $ne: "Completed" },
    });

    for (const task of tasks) {
      const deadline = new Date(task.deadline);
      const timeLeft = deadline.getTime() - now.getTime();

      const user = await User.findById(task.userId);

      if (!user) continue;

      // 24-hour reminder: between 24 hours and 24 hours 1 minute
      if (timeLeft <= 24 * 60 * 60 * 1000 &&
          timeLeft > 24 * 60 * 60 * 1000 - 60000) {
        await processReminder(task, user, "24_hours");
      }

      // 1-hour reminder: between 60 minutes and 59 minutes
      if (timeLeft <= 60 * 60 * 1000 &&
          timeLeft > 60 * 60 * 1000 - 60000) {
        await processReminder(task, user, "1_hour");
      }

      // Overdue reminder: once after the deadline
      if (timeLeft <= 0) {
        await processReminder(task, user, "overdue");
      }
    }
  } catch (error) {
    console.error("Deadline scheduler error:", error);
  }
};

// Run every minute
const startDeadlineReminder = () => {
  cron.schedule("* * * * *", checkDeadlines);

  console.log("TaskFlow deadline reminder scheduler started.");
};

module.exports = startDeadlineReminder;
