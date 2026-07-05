// Demo handler: pretend to send an email. Replace with real mail logic (e.g. nodemailer).
module.exports = async function sendEmail(payload) {
  const { to, subject } = payload || {};
  if (!to) throw new Error('sendEmail: "to" address is required in payload');

  await new Promise((resolve) => setTimeout(resolve, 500)); // simulate network delay
  return { sentTo: to, subject: subject || '(no subject)', sentAt: new Date().toISOString() };
};
