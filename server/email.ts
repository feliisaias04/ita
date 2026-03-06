import nodemailer from "nodemailer";

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || "587");

  if (!host || !user || !pass) return null;

  return nodemailer.createTransport({
    host, port, secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendApprovalEmail(toEmail: string, toName: string): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    console.log(`[EMAIL SKIP] No SMTP configured. Would send approval email to: ${toEmail}`);
    return;
  }
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await transporter.sendMail({
    from: `"CSA 2026 - ITA/URNM" <${from}>`,
    to: toEmail,
    subject: "CSA 2026 - O seu perfil foi aprovado",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #050D1A; color: #ffffff; padding: 32px; border-radius: 12px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="color: #C9A227; margin: 0;">CSA 2026</h1>
          <p style="color: #94A3B8; margin: 4px 0 0;">Congresso do Sector Agro-alimentar</p>
        </div>
        <div style="background: #0E1E3D; border-radius: 8px; padding: 24px; border: 1px solid #1A2D5A;">
          <p style="font-size: 16px; margin: 0 0 16px;">Prezado(a) <strong style="color: #C9A227;">${toName}</strong>,</p>
          <p style="font-size: 15px; line-height: 1.7; margin: 0 0 16px;">
            O <strong>Instituto de Tecnologia Agro-Alimentar (ITA)</strong>, integrado na 
            <strong>Universidade Rainha Njinga a Mbande</strong>, felicita por fazer parte do congresso e 
            desejamos sucesso e que seu perfil está aprovado.
          </p>
          <p style="font-size: 15px; line-height: 1.7; margin: 0 0 16px;">
            Já pode aceder à aplicação CSA 2026 com as suas credenciais e visualizar o seu QR code de participante.
          </p>
          <div style="background: rgba(201,162,39,0.1); border: 1px solid #C9A227; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0; color: #C9A227; font-weight: bold;">Próximos Passos:</p>
            <ul style="margin: 8px 0 0; color: #94A3B8;">
              <li>Faça login na aplicação CSA 2026</li>
              <li>Visualize o seu QR code pessoal</li>
              <li>Submeta a sua apresentação (se aplicável)</li>
              <li>Consulte o programa do congresso</li>
            </ul>
          </div>
        </div>
        <div style="text-align: center; margin-top: 24px; color: #4B6080; font-size: 12px;">
          <p>Universidade Rainha Njinga a Mbande<br>Instituto de Tecnologia Agro-Alimentar (ITA)<br>República de Angola</p>
          <p style="font-style: italic;">Honoris - Opus - Liberta</p>
        </div>
      </div>
    `,
  });
  console.log(`[EMAIL] Approval email sent to: ${toEmail}`);
}

export async function sendRejectionEmail(toEmail: string, toName: string): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    console.log(`[EMAIL SKIP] No SMTP configured. Would send rejection email to: ${toEmail}`);
    return;
  }
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await transporter.sendMail({
    from: `"CSA 2026 - ITA/URNM" <${from}>`,
    to: toEmail,
    subject: "CSA 2026 - Informação sobre o seu pedido de registo",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #050D1A; color: #ffffff; padding: 32px; border-radius: 12px;">
        <p>Prezado(a) ${toName},</p>
        <p>Infelizmente o seu pedido de registo para o CSA 2026 não pôde ser aprovado. Contacte o administrador para mais informações.</p>
        <p>Atenciosamente,<br>Instituto de Tecnologia Agro-Alimentar (ITA) / URNM</p>
      </div>
    `,
  });
}
