
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");

dotenv.config();

const connectDB = require("./config/db");

const {
  notFound,
  errorHandler,
} = require("./middleware/errorMiddleware");

const pushRoutes = require("./routes/pushRoutes");
const reminderRoutes = require("./routes/reminderRoutes");
const {
  startDeadlineReminder,
  checkDeadlines,
} = require("./jobs/deadlineReminder");
const app = express();

// Middleware
app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://task-flow-three-azure.vercel.app"
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));

app.use(express.json());

// Database connection
connectDB();

// Home route
app.get("/", (req, res) => {
  res.send("TaskFlow API is running!");
});

// API routes
app.use("/api/push", pushRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/projects", require("./routes/projectRoutes"));
app.use("/api/tasks", require("./routes/taskRoutes"));

// Error handling
app.use(notFound);
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  // Start automatic deadline reminders
  startDeadlineReminder();
});
