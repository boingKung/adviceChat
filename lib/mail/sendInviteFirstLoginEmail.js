import https from "https";
import { buildInviteFirstLoginEmail } from "./templates/inviteFirstLogin";

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const body = JSON.stringify(payload);

    const req = https.request(
      parsedUrl,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        // rejectUnauthorized: process.env.NODE_ENV === "production",
      },
      (res) => {
        let responseText = "";

        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          responseText += chunk;
        });
        res.on("end", () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            text: responseText,
          });
        });
      },
    );

    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

export async function sendInviteFirstLoginEmail({
  to,
  inviteUrl,
  roleName = "",
  platformNames = [],
}) {
  const { subject, text, html } = buildInviteFirstLoginEmail({
    inviteUrl,
    expireText: `${process.env.INVITE_TOKEN_EXPIRES_HOURS} hours`,
    appName: "Advice Chat",
    roleName,
    platformNames,
  });
  const mail_url = process.env.MAIL_API_URL;
  const mail_module = process.env.MAIL_API_MODULE;
  const res = await postJson(mail_url, {
    msg_type: "html",
    msg: html,
    module: mail_module,
    to,
    title: subject,
  });

  if (!res.ok) {
    throw new Error(`Send mail failed: ${res.status} ${res.text}`);
  }

  try {
    return JSON.parse(res.text);
  } catch {
    return { ok: true };
  }
}
