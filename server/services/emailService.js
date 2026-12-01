
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendDeadlineEmail = async (email, task, reminderType) => {
  let subject;
  let message;

  if (reminderType === "24_hours") {
    subject = `Deadline Tomorrow: ${task.title}`;
    message = "Your task deadline is approaching in 24 hours.";
  } else if (reminderType === "1_hour") {
    subject = `Deadline in 1 Hour: ${task.title}`;
    message = "Your task deadline is approaching in 1 hour.";
  } else {
    subject = `Task Overdue: ${task.title}`;
    message =
      "Your task deadline has passed. Please complete it as soon as possible.";
  }

  const deadline = new Date(task.deadline).toLocaleString();

  await transporter.sendMail({
    from: {
      name: "TaskFlow",
      address: process.env.SMTP_USER,
    },
    to: email,
    replyTo: process.env.SMTP_USER,
    subject,

    text: `
Hello!

${message}

Task: ${task.title}
Deadline: ${deadline}

Please log in to your TaskFlow dashboard to manage your task.

Team TaskFlow
    `.trim(),

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; color: #333;">
        <h2 style="color: #2563eb;">TaskFlow Reminder</h2>

        <p>Hello!</p>

        <p>${message}</p>

        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px;">
          <p><strong>Task:</strong> ${task.title}</p>
          <p><strong>Deadline:</strong> ${deadline}</p>
        </div>

        <p>Please log in to your TaskFlow dashboard to manage your task.</p>

        <p>Regards,<br/>Team TaskFlow</p>
      </div>
    `,
  });
};

module.exports = { sendDeadlineEmail };
