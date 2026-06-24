// lib/chatSession.js
export const CHAT_SESSION_MINUTES = 30;

export function addMinutes(dateValue, minutes) {
  const d = new Date(dateValue);
  return new Date(d.getTime() + minutes * 60 * 1000);
}

export function getRemainingSeconds(expiresAt, now = new Date()) {
  if (!expiresAt) return 0;
  const diff = new Date(expiresAt).getTime() - now.getTime();
  return Math.max(0, Math.floor(diff / 1000));
}

export function isSessionExpired(conversation, now = new Date()) {
  if (!conversation) return false;
  if (conversation.chatSessionStatus !== "active") return false;
  if (!conversation.chatSessionExpiresAt) return false;
  return new Date(conversation.chatSessionExpiresAt).getTime() <= now.getTime();
}

export function buildWaitingSession(conversation = null) {
  return {
    status: "waiting",
    lockedBy: "",
    lockedByMe: false,
    lockedByOther: false,
    startedAt: null,
    expiresAt: null,
    remainingSeconds: 0,
    canStart: true,
    canReply: false,
    canDone: false,
    canExtend: false,
    wasStarted: !!conversation?.chatSessionWasStarted,
  };
}

export function buildSessionResponse(conversation, userId) {
  if (!conversation) return buildWaitingSession();

  const active =
    conversation.chatSessionStatus === "active" &&
    conversation.chatSessionExpiresAt &&
    new Date(conversation.chatSessionExpiresAt).getTime() > Date.now();

  if (!active) {
    return buildWaitingSession(conversation);
  }

  const lockedBy = conversation.chatSessionAgent
    ? String(conversation.chatSessionAgent)
    : "";

  const lockedByMe = !!userId && lockedBy === String(userId);
  const lockedByOther = !!lockedBy && !lockedByMe;

  return {
    status: "active",
    lockedBy,
    lockedByMe,
    lockedByOther,
    startedAt: conversation.chatSessionStartedAt || null,
    expiresAt: conversation.chatSessionExpiresAt || null,
    remainingSeconds: getRemainingSeconds(conversation.chatSessionExpiresAt),
    canStart: false,
    canReply: lockedByMe,
    canDone: lockedByMe,
    canExtend: lockedByMe,
    wasStarted: !!conversation?.chatSessionWasStarted,
  };
}

export async function getConversationWithFreshSession(
  ConversationModel,
  conversationId,
) {
  let conversation = await ConversationModel.findById(conversationId).lean();

  if (!conversation) return null;

  if (isSessionExpired(conversation)) {
    await ConversationModel.updateOne(
      { _id: conversationId },
      {
        $set: {
          chatSessionStatus: "waiting",
          chatSessionAgent: null,
          chatSessionStartedAt: null,
          chatSessionExpiresAt: null,
          chatSessionLastExtendedAt: null,
        },
      },
    );

    conversation = {
      ...conversation,
      chatSessionStatus: "waiting",
      chatSessionAgent: null,
      chatSessionStartedAt: null,
      chatSessionExpiresAt: null,
      chatSessionLastExtendedAt: null,
    };
  }

  return conversation;
}
