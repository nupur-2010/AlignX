import nodemailer from "nodemailer";
import Mailgen from "mailgen";

const sendEmail = async (options) => {
    const mailGenerator = new Mailgen({
        theme: "default",
        product: {
            name: "AlignX",
            link: "https://alignx.app",
        },
    });

    const emailBody = mailGenerator.generate(options.mailgenContent);

    const emailText = mailGenerator.generatePlaintext(options.mailgenContent);

    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.EMAIL,
            pass: process.env.GOOGLE_APP_PASSWORD,
        },
    });

    const mail = {
        from: `"AlignX" <${process.env.EMAIL}>`,
        to: options.email,
        subject: options.subject,
        text: emailText,
        html: emailBody,
    };

    try {
        await transporter.sendMail(mail);
    } catch (error) {
        console.error("Error occured while sending email", error);
    }
};

const verifyMailgenContent = (username, otp) => {
    return {
        body: {
            name: username,
            intro: "Welcome to AlignX! We\'re very excited to have you on board.",
            action: {
                instructions:
                    "To get started with AlignX, please enter the following OTP :",
                button: {
                    color: "#22BC66",
                    text: `${otp}`,
                },
            },
            outro: "Need help, or have questions? Just reply to this email, we\'d love to help.",
        },
    };
};

const forgotPasswordMailgenContent = (username, forgot_password_url) => {
    return {
        body: {
            name: username,
            intro: "You have received this email because a password reset request for your account was received.",
            action: {
                instructions: "Click the button below to reset your password:",
                button: {
                    color: "#DC4D2F",
                    text: "Reset your password",
                    link: forgot_password_url,
                },
            },
            outro: "If you did not request a password reset, no further action is required on your part.",
        },
    };
};

export { sendEmail, verifyMailgenContent, forgotPasswordMailgenContent };
