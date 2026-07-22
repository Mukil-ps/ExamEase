import ContactMessage from "../models/ContactMessage.js";
import User from "../models/User.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { isValidEmail } from "../utils/validators.js";
import { sendEmail } from "../utils/sendEmail.js";
import { notify } from "./notificationController.js"; // NEW

/**
 * FIX -- this used to only save the ContactMessage row and stop there, so
 * submitting the form did nothing anyone would ever see: no email, no
 * in-app notification, nobody found out. Now it does two things:
 *
 *  1. In-app: every staff member gets a "New contact form submission"
 *     notification in their bell (reuses the same Notification system
 *     as incharge/hall requests -- see notificationController.js).
 *  2. Email (optional): if ADMIN_EMAIL is set in .env, an email is also
 *     sent there. If it's not set, this step is skipped -- the in-app
 *     notification alone is enough to know someone submitted the form.
 */
/** POST /api/contact  Body: { email } -- public, no login required */
export const submitContact = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }

  await ContactMessage.create({ email });

  // NEW -- notify every staff account in-app
  const staffAccounts = await User.find({ role: "staff" }).select("_id");
  await Promise.all(
    staffAccounts.map((s) =>
      notify({
        user: s._id,
        title: "New contact form submission",
        message: `${email} submitted the contact form on the home page.`,
        type: "ContactSubmission",
      })
    )
  );

  // NEW -- optional email to a configured admin address, on top of the in-app notification
  if (process.env.ADMIN_EMAIL) {
    await sendEmail({
      to: process.env.ADMIN_EMAIL,
      subject: "ExamEase: new contact form submission",
      html: `<p>Someone submitted the contact form on the home page.</p>
             <p><b>Email:</b> ${email}</p>`,
    });
  }

  res.json({ message: "Thanks! We'll be in touch." });
});
