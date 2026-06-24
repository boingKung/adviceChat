// app/lib/facebook.js
export async function sendFacebookTextMessage({
  pageId,
  pageAccessToken,
  recipientId,
  text,
}) {
  const res = await fetch(
    `https://graph.facebook.com/v25.0/${pageId}/messages?access_token=${encodeURIComponent(pageAccessToken)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_type: "RESPONSE",
        recipient: {
          id: recipientId,
        },
        message: {
          text,
        },
      }),
    },
  );

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data?.error?.message || "Facebook send message failed");
  }

  return data;
}
