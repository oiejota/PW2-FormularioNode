const express = require('express');
const app = express();
const path = require('path');
const { validate } = require('deep-email-validator');
require('dotenv').config();
const nodemailer = require('nodemailer');
const dns = require('dns');
const { MailtrapClient } = require('mailtrap');

dns.setServers(['8.8.8.8', '8.8.4.4']);

const port = 3000;

app.use(express.static('public'));
app.use(express.json());

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contactform.html'));
});

async function verifyRecaptcha(token) {
    const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
    const recaptchaUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${recaptchaSecret}&response=${token}`;

    const response = await fetch(recaptchaUrl, {
        method: 'POST'
    });

    const result = await response.json();

    return result.success;
}

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

async function sendTestEmail() {
    const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: process.env.EMAIL_TO,
        subject: 'Mailtrap Email Testing',
        html: '<h1>Mailtrap Email Testing</h1>',
        text: 'Mailtrap Email Testing'
    });

    console.log('Message sent: %s', info.messageId);

    return info;
}

const client = new MailtrapClient({
    token: process.env.MAILTRAP_TOKEN,
    testInboxId: process.env.TEST_INBOX_ID,
    accountId: process.env.ACCOUNT_ID
});

const inboxesClient = client.testing.inboxes;
const messagesClient = client.testing.messages;

async function testMailtrapAPI() {
    await sendTestEmail();

    const inboxes = await inboxesClient.getList();

    if (inboxes && inboxes.length > 0) {
        const firstInboxId = inboxes[0].id;

        console.log(`First inbox ID: ${firstInboxId}`);

        const messages = await messagesClient.get(firstInboxId);

        if (messages && messages.length > 0) {
            const firstMessageId = messages[0].id;

            console.log(`First message ID: ${firstMessageId}`);

            const analysis = await messagesClient.getHtmlAnalysis(firstInboxId, firstMessageId);
            console.log('Análise HTML:', analysis);

            const htmlMessage = await messagesClient.getHtmlMessage(firstInboxId, firstMessageId);
            console.log('Mensagem HTML:', htmlMessage);

            const textMessage = await messagesClient.getTextMessage(firstInboxId, firstMessageId);
            console.log('Mensagem de Texto:', textMessage);

            const headers = await messagesClient.getMailHeaders(firstInboxId, firstMessageId);
            console.log('Cabeçalhos de Email:', headers);

            const eml = await messagesClient.getMessageAsEml(firstInboxId, firstMessageId);
            console.log('Mensagem como EML:', eml);

            const htmlSource = await messagesClient.getMessageHtmlSource(firstInboxId, firstMessageId);
            console.log('Fonte HTML:', htmlSource);

            const rawMessage = await messagesClient.getRawMessage(firstInboxId, firstMessageId);
            console.log('Mensagem Bruta:', rawMessage);

            const spamScore = await messagesClient.getSpamScore(firstInboxId, firstMessageId);
            console.log('Spam Score:', spamScore);

            const emailMessage = await messagesClient.showEmailMessage(firstInboxId, firstMessageId);
            console.log('Mensagem de Email:', emailMessage);

            const updateStatus = await messagesClient.updateMessage(firstInboxId, firstMessageId, {
                isRead: false
            });

            console.log('Status de Atualização:', updateStatus);

            const response = await messagesClient.deleteMessage(firstInboxId, firstMessageId);
            console.log('Resposta de Exclusão:', response);

        } else {
            console.log('Nenhuma mensagem encontrada na caixa de entrada.');
        }
    } else {
        console.log('Nenhuma caixa de entrada encontrada.');
    }
}

app.post('/send-email', async (req, res) => {
    console.log('Recebi uma requisição para enviar email!');

    const {
        name,
        email,
        subject,
        message,
        'g-recaptcha-response': recaptchaToken
    } = req.body;

    if (!name || !email || !subject || !message || !recaptchaToken) {
        return res.status(400).json({
            status: 'error',
            message: 'Todos os campos são obrigatórios.'
        });
    }

    try {
        const isRecaptchaValid = await verifyRecaptcha(recaptchaToken);

        if (!isRecaptchaValid) {
            return res.status(400).json({
                status: 'error',
                message: 'Falha na validação do reCAPTCHA.'
            });
        }

        const validationResult = await validate(email);

        console.log('Email recebido:', email);
        console.log('Resultado da validação:', validationResult);

        if (!validationResult.valid) {
            return res.status(400).json({
                status: 'error',
                message: 'Endereço de email inválido.'
            });
        }

        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: process.env.EMAIL_TO,
            replyTo: email,
            subject: subject,
            text: `From: ${name}\nEmail: ${email}\n\n${message}`
        };

        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                console.log('Erro:', error);

                return res.status(500).json({
                    status: 'error',
                    message: 'Falha ao enviar email devido a erro no servidor.'
                });
            }

            console.log('Resposta do Mailtrap:', info.response);

            res.status(200).json({
                status: 'success',
                message: 'Email enviado com sucesso'
            });
        });

    } catch (error) {
        console.error('Erro:', error);

        res.status(500).json({
            status: 'error',
            message: 'Ocorreu um erro no servidor.'
        });
    }
});

app.listen(port, () => {
    console.log(`Servidor funcionando na porta ${port}`);
});
