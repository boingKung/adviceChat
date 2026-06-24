export function buildInviteFirstLoginEmail({
  inviteUrl,
  expireText = "24 hours",
  appName = "Advice Chat",
  roleName = "",
  platformNames = [],
}) {
  const platformText =
    platformNames.length > 0 ? platformNames.join(", ") : "-";

  const subject = `You've been invited to ${appName}`;

  const text = [
    `Hello,`,
    ``,
    `You have been invited to join ${appName}.`,
    roleName ? `Role: ${roleName}` : "",
    `Platforms: ${platformText}`,
    ``,
    `To set up your account for the first time, please open this link:`,
    `${inviteUrl}`,
    ``,
    `This link will expire in ${expireText}.`,
    `If you did not expect this invitation, you can ignore this email.`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `
    <!doctype html>
    <html>
      <body style="margin:0;padding:0;background:#f6f8fb;font-family:Arial,sans-serif;color:#111827;">
        <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
          <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
            <h2 style="margin:0 0 16px;font-size:24px;color:#111827;">
              You've been invited to Advice Chat
            </h2>

            <p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#374151;">
              Hello,
            </p>

            <p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#374151;">
              You have been invited to join <strong>${appName}</strong>.
            </p>

            ${
              roleName
                ? `<p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#4b5563;"><strong>Role:</strong> ${roleName}</p>`
                : ""
            }

            <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#4b5563;">
              <strong>Platforms:</strong> ${platformText}
            </p>

            <div style="margin:24px 0;">
              <a
                href="${inviteUrl}"
                style="display:inline-block;background:#2555C0;color:#ffffff;text-decoration:none;padding:14px 22px;border-radius:10px;font-size:16px;font-weight:600;"
              >
                Set up your account
              </a>
            </div>

            <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#6b7280;">
              This link will expire in ${expireText}.
            </p>

            <p style="margin:0;font-size:14px;line-height:1.6;color:#6b7280;">
              If you did not expect this invitation, you can safely ignore this email.
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  return { subject, text, html };
}
