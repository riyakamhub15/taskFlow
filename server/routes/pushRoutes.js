
const express = require("express");
const router = express.Router();

const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { sendPushNotification } = require("../services/pushService");

// Get public VAPID key
router.get("/public-key", (req, res) => {
  res.json({
    publicKey: process.env.VAPID_PUBLIC_KEY,
  });
});

// Save browser push subscription
router.post("/subscribe", authMiddleware, async (req, res) => {
  try {
    const subscription = req.body;

    if (
      !subscription.endpoint ||
      !subscription.keys?.p256dh ||
      !subscription.keys?.auth
    ) {
      return res.status(400).json({
        message: "Invalid push subscription",
      });
    }

    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    user.pushSubscriptions = user.pushSubscriptions.filter(
  (item) => item.endpoint !== subscription.endpoint
);

user.pushSubscriptions.push(subscription);

await user.save();

    res.status(200).json({
      message: "Browser subscribed successfully!",
    });
  } catch (error) {
  console.error("Subscription save error:", error);

  res.status(500).json({
    message: "Failed to save subscription",
  });
}
});
// Test browser push notification

router.post("/test", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    if (!user || !user.pushSubscriptions?.length) {
      return res.status(400).json({
        message: "No browser subscription found.",
      });
    }

    let sentCount = 0;
    const failures = [];

    for (let i = 0; i < user.pushSubscriptions.length; i++) {
      const subscription = user.pushSubscriptions[i];

      try {
        const success = await sendPushNotification(subscription, {
          title: "TaskFlow Test",
          body: "Your browser push notifications are working!",
          url: "/dashboard",
        });

       if (success) {
  sentCount++;
} else {
  user.pushSubscriptions = user.pushSubscriptions.filter(
    (item) => item.endpoint !== subscription.endpoint
  );
}
      } catch (error) {
        failures.push({
          subscription: i,
          statusCode: error.statusCode || "Unknown",
          message: error.message,
        });

        console.error(
          `Subscription ${i} failed:`,
          error.statusCode,
          error.message
        );
      }
    }
await user.save();
    res.json({
      message: "Push test completed.",
      totalSubscriptions: user.pushSubscriptions.length,
      successful: sentCount,
      failed: failures.length,
      failures,
    });
  } catch (error) {
    console.error("Test push error:", error);

    res.status(500).json({
      message: "Failed to test notifications.",
    });
  }
});


module.exports = router;
