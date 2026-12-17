import nodemailer from "nodemailer";

const testAccount = await nodemailer.createTestAccount();

const transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: {
        user: testAccount.user,
        pass: testAccount.pass
    }
});

export async function sendWelcomeEmail(email, username) {
    const info = await transporter.sendMail({
        from: '"Scrim Manager" <noreply@scrimmanager.com>',
        to: email,
        subject: "Welcome to Scrim Manager",
        html: `
            <h1>Welcome ${username}!</h1>
            <p>Your account has been created successfully.</p>
            <p>You can now log in and start using Scrim Manager.</p>
        `
    });

    console.log("Preview URL:", nodemailer.getTestMessageUrl(info));
}