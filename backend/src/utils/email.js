const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendLowStockAlert = async (materials) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('📧 Email not configured, skipping low stock alert');
    return;
  }

  const materialList = materials
    .map(
      (m) =>
        `• ${m.name} (SKU: ${m.sku}) — Current: ${m.quantity} ${m.unit}, Minimum: ${m.minimum_stock || m.minimumStock}`,
    )
    .join('\n');

  try {
    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: process.env.NOTIFICATION_EMAIL,
      subject: `⚠️ Low Stock Alert — ${materials.length} material(s) below minimum`,
      text: `The following materials are below minimum stock levels:\n\n${materialList}\n\nPlease take action to reorder.`,
      html: `
        <h2>⚠️ Low Stock Alert</h2>
        <p>${materials.length} material(s) are below minimum stock levels:</p>
        <table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;">
          <tr style="background:#f44336;color:white;">
            <th>Material</th><th>SKU</th><th>Current Stock</th><th>Minimum Stock</th>
          </tr>
          ${materials
            .map(
              (m) => `
          <tr>
            <td>${m.name}</td>
            <td>${m.sku}</td>
            <td>${m.quantity} ${m.unit}</td>
            <td>${m.minimum_stock || m.minimumStock}</td>
          </tr>`,
            )
            .join('')}
        </table>
        <p style="margin-top:16px;">Please take action to reorder these materials.</p>
      `,
    });
    console.log('📧 Low stock alert email sent successfully');
  } catch (err) {
    console.error('📧 Failed to send email:', err.message);
  }
};

module.exports = { sendLowStockAlert };
