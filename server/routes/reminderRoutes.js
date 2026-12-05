
const express = require("express");
const router = express.Router();

const { checkDeadlines } = require("../jobs/deadlineReminder");

router.post("/check", async (req, res) => {
  try {
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || req.headers["x-cron-secret"] !== cronSecret) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    await checkDeadlines();

    res.status(200).json({
      message: "Deadline reminders checked successfully",
    });
  } catch (error) {
    console.error("Reminder route error:", error);

    res.status(500).json({
      message: "Failed to check deadline reminders",
    });
  }
});

module.exports = router;
