
const cron = require("node-cron");

const Task = require("../models/Task");
const User = require("../models/User");
const ReminderLog = require("../models/ReminderLog");

const { sendDeadlineEmail } = require("../services/emailService");
const { sendPushNotification } = require("../services/pushService");

const alreadySent = async (taskId, reminderType, channel) => {
  return ReminderLog.exists({
    taskId,
    reminderType,
    channel,
  });
};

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

// Send push notifications to registered devices
const sendTaskPush = async (user, task, reminderType) => {
  let sent = false;
  let subscriptionsRemoved = false;

  for (const subscription of [...(user.pushSubscriptions || [])]) {
    try {
      const success = await sendPushNotification(subscription, {
        title: "TaskFlow Deadline Reminder",
        body:
          reminderType === "overdue"
            ? `${task.title} is overdue!`
            : reminderType === "24_hours"
            ? `${task.title} is due in 24 hours.`
            : `${task.title} is due in 1 hour.`,
        url: "/dashboard",
      });

      if (success) {
        sent = true;
      } else {
        user.pushSubscriptions = user.pushSubscriptions.filter(
          (item) => item.endpoint !== subscription.endpoint
        );

        subscriptionsRemoved = true;
      }
    } catch (error) {
      console.error("Push delivery failed:", error.statusCode || "", error.message);
    }
  }

  if (subscriptionsRemoved) {
    await user.save();
  }

  return sent;
};

// Process push and email independently
const processReminder = async (task, user, reminderType) => {
  // Push notification
  try {
    if (!(await alreadySent(task._id, reminderType, "push"))) {
      const sent = await sendTaskPush(user, task, reminderType);

      if (sent) {
        await saveReminder(
          task._id,
          user._id,
          reminderType,
          "push"
        );
      }
    }
  } catch (error) {
    console.error("Push reminder error:", error.message);
  }

  // Email notification
  try {
    if (
      user.email &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      !(await alreadySent(task._id, reminderType, "email"))
    ) {
    await sendDeadlineEmail(user.email, task, reminderType);

      await saveReminder(
        task._id,
        user._id,
        reminderType,
        "email"
      );

      console.log(`Email reminder sent: ${task.title}`);
    }
  } catch (error) {
    console.error("Email reminder error:", error.message);
  }
};

// Check all pending tasks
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

      // 24-hour reminder with a 5-minute catch-up window
      if (
        timeLeft <= 24 * 60 * 60 * 1000 &&
        timeLeft > 24 * 60 * 60 * 1000 - 5 * 60 * 1000
      ) {
        await processReminder(task, user, "24_hours");
      }

      // 1-hour reminder with a 5-minute catch-up window
      if (
        timeLeft <= 60 * 60 * 1000 &&
        timeLeft > 60 * 60 * 1000 - 5 * 60 * 1000
      ) {
        await processReminder(task, user, "1_hour");
      }

      // Overdue reminder only once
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

module.exports = {
  startDeadlineReminder,
  checkDeadlines,
};
