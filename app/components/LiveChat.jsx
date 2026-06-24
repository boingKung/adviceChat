// app/components/LiveChat.jsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";

const INITIAL_MESSAGE_LIMIT = 50;
const OLDER_MESSAGES_THRESHOLD_PX = 120;
const BOTTOM_STICKY_THRESHOLD_PX = 96;
const MESSAGE_FALLBACK_SYNC_MS = 5000;

function getMessageTimeMs(message) {
  if (!message?.sentAt) return 0;

  const time = new Date(message.sentAt).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function sortMessagesByTime(rows) {
  return [...rows].sort((a, b) => {
    const timeDiff = getMessageTimeMs(a) - getMessageTimeMs(b);
    if (timeDiff !== 0) return timeDiff;

    return String(a?._id || "").localeCompare(String(b?._id || ""));
  });
}

function appendRealtimeMessage(rows, message) {
  if (!message?._id) return rows;

  const exists = rows.some(
    (item) => String(item._id) === String(message._id),
  );

  if (exists) return rows;

  return sortMessagesByTime([...rows, message]);
}

function mergeRealtimeMessages(rows, nextMessages = []) {
  if (!Array.isArray(nextMessages) || nextMessages.length === 0) return rows;

  const seen = new Set(rows.map((item) => String(item?._id || "")));
  const additions = nextMessages.filter(
    (item) => item?._id && !seen.has(String(item._id)),
  );

  return additions.length > 0 ? sortMessagesByTime([...rows, ...additions]) : rows;
}

function formatTime(dateValue) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDayLabel(dateValue) {
  if (!dateValue) return "";

  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";

  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const dateOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  };

  if (isToday) {
    return `Today, ${d.toLocaleDateString("en-GB", dateOptions)}`;
  }

  const fullDate = d.toLocaleDateString("en-GB", {
    weekday: "long",
    ...dateOptions,
  });

  return fullDate;
}

function getDayKey(dateValue) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMinuteKey(dateValue) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  const hour = `${d.getHours()}`.padStart(2, "0");
  const minute = `${d.getMinutes()}`.padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function formatCountdown(totalSeconds) {
  const sec = Math.max(0, Number(totalSeconds || 0));
  const hh = String(Math.floor(sec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function getUserDisplayName(senderUser, fallback = "Agent") {
  if (!senderUser) return fallback;

  return (
    senderUser.fullName ||
    `${senderUser.firstName || ""} ${senderUser.lastName || ""}`.trim() ||
    senderUser.email ||
    fallback
  );
}

function getMessageSenderKey(message) {
  if (!message) return "";

  const senderType = message.senderType || message.direction || "";
  const senderUserId =
    message.senderUser?._id || message.senderUser?.id || message.senderUser || "";

  return `${senderType}:${senderUserId || "external"}`;
}

const EMPTY_SESSION = {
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
  wasStarted: false,
};

export default function LiveChat({
  user,
  conversation,
  platformId,
  onConversationPatched,
  onUnauthorized,
}) {
  const [messages, setMessages] = useState([]);
  const [session, setSession] = useState(EMPTY_SESSION);
  const [loading, setLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [extending, setExtending] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [followUpdating, setFollowUpdating] = useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [isChatScrolling, setIsChatScrolling] = useState(false);

  const bodyRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const shouldStickToBottomRef = useRef(false);
  const prependStateRef = useRef(null);
  const scrollFadeTimerRef = useRef(null);

  const conversationId = conversation?._id || "";

  const applyPagination = (data) => {
    setHasMoreMessages(Boolean(data?.pagination?.hasMore));
    setNextCursor(data?.pagination?.nextCursor || null);
  };

  const buildMessagesUrl = (cursor = null) => {
    const params = new URLSearchParams({
      limit: String(INITIAL_MESSAGE_LIMIT),
    });

    if (cursor?.beforeId && cursor?.beforeSentAt) {
      params.set("beforeId", cursor.beforeId);
      params.set("beforeSentAt", cursor.beforeSentAt);
    }

    return `/api/conversations/${conversationId}/messages?${params.toString()}`;
  };

  const isNearBottom = () => {
    const node = bodyRef.current;
    if (!node) return true;

    const distanceFromBottom =
      node.scrollHeight - node.scrollTop - node.clientHeight;

    return distanceFromBottom <= BOTTOM_STICKY_THRESHOLD_PX;
  };

  const scrollToLatest = (behavior = "smooth") => {
    const node = bodyRef.current;
    if (!node) return;

    node.scrollTo({
      top: node.scrollHeight,
      behavior,
    });
    setShowJumpToLatest(false);
  };

  const focusComposer = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    });
  };

  const syncLatestMessages = useCallback(async () => {
    if (!conversationId) return;

    try {
      const res = await fetch(buildMessagesUrl(), {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      if (!res.ok) return;

      const latestMessages = Array.isArray(data?.messages) ? data.messages : [];
      const shouldFollowMessage = isNearBottom();
      shouldStickToBottomRef.current = shouldFollowMessage;
      if (!shouldFollowMessage) {
        setShowJumpToLatest(true);
      }

      setMessages((prev) => mergeRealtimeMessages(prev, latestMessages));
      setSession(data?.session || EMPTY_SESSION);
      applyPagination(data);

      if (data?.conversation?._id) {
        onConversationPatched?.(data.conversation._id, {
          lastMessageText: data.conversation.lastMessageText || "",
          lastMessageAt: data.conversation.lastMessageAt || null,
          unreadCount: data.conversation.unreadCount || 0,
          status: data.conversation.status || "",
        });
      }
    } catch (err) {
      console.error("[livechat:fallback-sync:error]", err);
    }
  }, [conversationId, onConversationPatched, onUnauthorized]);

  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      setText("");
      setError("");
      setSession(EMPTY_SESSION);
      setHasMoreMessages(false);
      setNextCursor(null);
      setShowJumpToLatest(false);
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setLoading(true);
        setError("");

        const res = await fetch(buildMessagesUrl(), {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }

        if (!res.ok) {
          setMessages([]);
          setSession(EMPTY_SESSION);
          setHasMoreMessages(false);
          setNextCursor(null);
          setError(data?.error || "โหลดข้อความไม่สำเร็จ");
          return;
        }

        shouldStickToBottomRef.current = true;
        setShowJumpToLatest(false);
        setMessages(Array.isArray(data?.messages) ? data.messages : []);
        setSession(data?.session || EMPTY_SESSION);
        applyPagination(data);
      } catch (err) {
        if (err?.name === "AbortError") return;
        console.error(err);
        setMessages([]);
        setSession(EMPTY_SESSION);
        setHasMoreMessages(false);
        setNextCursor(null);
        setError("โหลดข้อความไม่สำเร็จ");
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return;

    const syncWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      syncLatestMessages();
    };

    const timer = setInterval(syncWhenVisible, MESSAGE_FALLBACK_SYNC_MS);
    document.addEventListener("visibilitychange", syncWhenVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, [conversationId, syncLatestMessages]);

  useEffect(() => {
    if (!conversationId) return;

    const node = bodyRef.current;
    if (!node) return;

    const handleScroll = async () => {
      setIsChatScrolling(true);
      if (scrollFadeTimerRef.current) {
        clearTimeout(scrollFadeTimerRef.current);
      }
      scrollFadeTimerRef.current = setTimeout(() => {
        setIsChatScrolling(false);
        scrollFadeTimerRef.current = null;
      }, 220);

      setShowJumpToLatest(!isNearBottom());

      if (node.scrollTop > OLDER_MESSAGES_THRESHOLD_PX) return;
      if (!hasMoreMessages || !nextCursor || loading || loadingOlder) return;

      try {
        setLoadingOlder(true);
        prependStateRef.current = {
          scrollHeight: node.scrollHeight,
          scrollTop: node.scrollTop,
        };

        const res = await fetch(buildMessagesUrl(nextCursor), {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }

        if (!res.ok) {
          setError(data?.error || "โหลดข้อความข้อความไม่สำเร็จ");
          return;
        }

        const olderMessages = Array.isArray(data?.messages) ? data.messages : [];

        setMessages((prev) => {
          if (olderMessages.length === 0) return prev;

          const seen = new Set(prev.map((item) => String(item._id)));
          const nextItems = olderMessages.filter(
            (item) => !seen.has(String(item?._id)),
          );

          return nextItems.length > 0 ? [...nextItems, ...prev] : prev;
        });

        applyPagination(data);
      } catch (err) {
        console.error(err);
        setError("โหลดข้อความข้อความไม่สำเร็จ");
      } finally {
        setLoadingOlder(false);
      }
    };

    node.addEventListener("scroll", handleScroll);

    return () => {
      node.removeEventListener("scroll", handleScroll);
      if (scrollFadeTimerRef.current) {
        clearTimeout(scrollFadeTimerRef.current);
        scrollFadeTimerRef.current = null;
      }
    };
  }, [conversationId, hasMoreMessages, nextCursor, loading, loadingOlder, onUnauthorized]);

  useEffect(() => {
    if (!conversationId) return;

    const socket = io({
      withCredentials: true,
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("[socket:conversation:connect]", {
        socketId: socket.id,
        conversationId,
      });
      socket.emit("join:conversation", {
        conversationId,
      });
    });

    socket.on("connect_error", (err) => {
      console.error("[socket:conversation:connect_error]", {
        message: err?.message || "",
        conversationId,
      });
    });

    socket.on("disconnect", (reason) => {
      console.warn("[socket:conversation:disconnect]", {
        reason,
        conversationId,
      });
    });

    socket.on("auth:error", ({ reason } = {}) => {
      console.error("[socket:conversation:auth_error]", { conversationId });
      onUnauthorized?.(reason);
    });

    socket.on("session:replaced", ({ reason } = {}) => {
      onUnauthorized?.(reason || "session_replaced");
    });

    socket.on("conversation:message:new", ({ conversationId: incomingId, message }) => {
      console.log("[socket:conversation:event]", {
        incomingId,
        messageId: message?._id || "",
      });
      if (String(incomingId) !== String(conversationId)) return;

      const shouldFollowMessage = isNearBottom();
      shouldStickToBottomRef.current = shouldFollowMessage;
      if (!shouldFollowMessage) {
        setShowJumpToLatest(true);
      }

      setMessages((prev) => {
        return appendRealtimeMessage(prev, message);
      });
    });

    socket.on(
      "conversation:session:update",
      ({ conversationId: incomingId, session: nextSession }) => {
        if (String(incomingId) !== String(conversationId)) return;
        setSession(nextSession || EMPTY_SESSION);
      },
    );

    return () => {
      socket.emit("leave:conversation", { conversationId });
      socket.disconnect();
    };
  }, [conversationId, onUnauthorized]);

  useEffect(() => {
    const node = bodyRef.current;

    if (prependStateRef.current && node) {
      const { scrollHeight, scrollTop } = prependStateRef.current;
      node.scrollTop = node.scrollHeight - scrollHeight + scrollTop;
      prependStateRef.current = null;
      return;
    }

    if (!shouldStickToBottomRef.current) return;

    const behavior = loading ? "auto" : "smooth";

    requestAnimationFrame(() => {
      scrollToLatest(behavior);

      requestAnimationFrame(() => {
        scrollToLatest(behavior);
        shouldStickToBottomRef.current = false;
      });
    });
  }, [messages, loading]);

  useEffect(() => {
    if (!session?.expiresAt) return;

    const tick = () => {
      setSession((prev) => {
        if (!prev?.expiresAt) return prev;

        const remaining = Math.max(
          0,
          Math.floor((new Date(prev.expiresAt).getTime() - Date.now()) / 1000),
        );

        if (remaining <= 0) {
          return EMPTY_SESSION;
        }

        return {
          ...prev,
          remainingSeconds: remaining,
        };
      });
    };

    tick();

    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session?.expiresAt]);

  const items = useMemo(() => {
    const result = [];
    let lastDayKey = "";

    for (const msg of messages) {
      const dayKey = getDayKey(msg?.sentAt);

      if (dayKey && dayKey !== lastDayKey) {
        result.push({
          type: "day",
          key: `day-${dayKey}`,
          label: formatDayLabel(msg?.sentAt),
        });
        lastDayKey = dayKey;
      }

      result.push({
        type: "message",
        key: msg?._id || `msg-${Math.random()}`,
        data: msg,
      });
    }

    return result;
  }, [messages]);

  const appendMessage = (message) => {
    if (!message?._id) return;

    shouldStickToBottomRef.current = true;
    setShowJumpToLatest(false);
    setMessages((prev) => {
      return appendRealtimeMessage(prev, message);
    });
  };

  const handleStartChat = async () => {
    if (!conversationId || starting) return;

    try {
      setStarting(true);
      setError("");

      const res = await fetch(`/api/conversations/${conversationId}/start-chat`, {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        if (data?.session) setSession(data.session);
        setError(data?.error || "Start Chat ไม่สำเร็จ");
        return;
      }

      setSession(data?.session || EMPTY_SESSION);
      if (data?.message) {
        appendMessage(data.message);
      }
      onConversationPatched?.(conversationId, {
        unreadCount: 0,
      });
      focusComposer();
    } catch (err) {
      console.error(err);
      setError("Start Chat ไม่สำเร็จ");
    } finally {
      setStarting(false);
    }
  };

  const handleDoneChat = async () => {
    if (!conversationId || ending) return;

    try {
      setEnding(true);
      setError("");

      const res = await fetch(`/api/conversations/${conversationId}/done-chat`, {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        if (data?.session) setSession(data.session);
        setError(data?.error || "Done Chat ไม่สำเร็จ");
        return;
      }

      setSession(data?.session || EMPTY_SESSION);
      if (data?.message) {
        appendMessage(data.message);
      }
    } catch (err) {
      console.error(err);
      setError("Done Chat ไม่สำเร็จ");
    } finally {
      setEnding(false);
    }
  };

  const handleExtendChat = async () => {
    if (!conversationId || extending) return;

    try {
      setExtending(true);
      setError("");

      const res = await fetch(`/api/conversations/${conversationId}/extend-chat`, {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        if (data?.session) setSession(data.session);
        setError(data?.error || "เพิ่มเวลาไม่สำเร็จ");
        return;
      }

      setSession(data?.session || EMPTY_SESSION);
    } catch (err) {
      console.error(err);
      setError("เพิ่มเวลาไม่สำเร็จ");
    } finally {
      setExtending(false);
    }
  };

  const handleSend = async () => {
    const value = text.trim();
    if (!value || !conversationId || sending || !session?.canReply) return;

    try {
      setSending(true);
      setError("");

      const res = await fetch(`/api/conversations/${conversationId}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          text: value,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (!res.ok) {
        if (data?.session) setSession(data.session);
        setError(data?.error || "ส่งข้อความไม่สำเร็จ");
        return;
      }

      if (data?.message) {
        appendMessage(data.message);

        onConversationPatched?.(conversationId, {
          lastMessageText: data.message.text || "",
          lastMessageAt: data.message.sentAt || new Date().toISOString(),
          unreadCount: 0,
          lastMessageSenderType: "agent",
          lastMessageDirection: "out",
        });
      }

      if (data?.session) {
        setSession(data.session);
      }

      setText("");
    } catch (err) {
      console.error(err);
      setError("ส่งข้อความไม่สำเร็จ");
    } finally {
      setSending(false);
      focusComposer();
    }
  };

  const handleToggleFollow = async (e) => {
    e?.preventDefault();
    e?.stopPropagation();

    if (!conversationId || followUpdating) return;

    const nextFollowing = !conversation?.isFollowing;

    try {
      setFollowUpdating(true);
      setError("");

      const res = await fetch(`/api/conversations/${conversationId}/follow`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          following: nextFollowing,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized?.(data?.reason);
        return;
      }

      if (!res.ok) {
        setError(data?.error || "Follow update failed");
        return;
      }

      onConversationPatched?.(conversationId, {
        isFollowing: Boolean(data?.isFollowing),
      });
    } catch (err) {
      console.error(err);
      setError("Follow update failed");
    } finally {
      setFollowUpdating(false);
    }
  };

  const handleKeyDown = async (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      await handleSend();
    }
  };

  if (!conversationId) {
    return (
      <div className="livechat-empty">
        <div className="livechat-empty-box">
          กรุณาเลือกห้องแชทจากรายการด้านซ้าย
        </div>
      </div>
    );
  }

  const isActiveByMe = session?.status === "active" && session?.lockedByMe;
  const isLockedByOther =
    session?.status === "active" && session?.lockedByOther;
  const hasStartedBefore = !!session?.wasStarted;
  const isInitialWaiting =
    !isActiveByMe && !hasStartedBefore && !isLockedByOther;
  const isPostChatWaiting =
    !isActiveByMe && hasStartedBefore && !isLockedByOther;

  const initialWaitingMessage = (
    <>
      Please press "Start Chat" to start chatting again <br />
      Bot will automatically reply to messages when the conversation cannot be
      started in <br />
      <span className="text-[#F04438] font-bold">00:04:35</span>
    </>
  );

  const afterDoneWaitingMessage = `Click "Start Chat" to start chatting with the user`;
  const lockedByOtherMessage = `Another agent is handling this chat${
    session?.remainingSeconds
      ? ` (${formatCountdown(session.remainingSeconds)})`
      : ""
  }`;

  return (
    <div className="livechat-wrap">
      <div className="livechat-header">
        <div className="livechat-header-left">
          <button
            className={
              conversation?.isFollowing ? "follow-button-active" : "follow-button"
            }
            type="button"
            onClick={handleToggleFollow}
            disabled={followUpdating}
          >
            <span className="follow-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20.5 5.5V20.5L16.5 17.5H3.5C2.947 17.5 2.5 17.053 2.5 16.5V5.5C2.5 4.947 2.947 4.5 3.5 4.5H19.5C20.053 4.5 20.5 4.947 20.5 5.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 8C11.8674 8 11.7402 8.05268 11.6464 8.14645C11.5527 8.24021 11.5 8.36739 11.5 8.5V10.5H9.5C9.36739 10.5 9.24021 10.5527 9.14645 10.6464C9.05268 10.7402 9 10.8674 9 11C9 11.1326 9.05268 11.2598 9.14645 11.3536C9.24021 11.4473 9.36739 11.5 9.5 11.5H11.5V13.5C11.5 13.6326 11.5527 13.7598 11.6464 13.8536C11.7402 13.9473 11.8674 14 12 14C12.1326 14 12.2598 13.9473 12.3536 13.8536C12.4473 13.7598 12.5 13.6326 12.5 13.5V11.5H14.5C14.6326 11.5 14.7598 11.4473 14.8536 11.3536C14.9473 11.2598 15 11.1326 15 11C15 10.8674 14.9473 10.7402 14.8536 10.6464C14.7598 10.5527 14.6326 10.5 14.5 10.5H12.5V8.5C12.5 8.36739 12.4473 8.24021 12.3536 8.14645C12.2598 8.05268 12.1326 8 12 8Z" fill="currentColor"/>
              </svg>
              {conversation?.isFollowing ? "Unfollow" : "Follow"}
            </span>
          </button>
          <button className="assign-button" type="button">
            Assign to
          </button>
        </div>

        <div className="livechat-header-right">
          <button type="button">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M17 5.42C17 3.534 15.466 2 13.58 2H3.42C1.534 2 0 3.534 0 5.42C0 6.235 0.292 7.026 0.824 7.646L6 13.686V17.707C6 18.176 6.224 18.624 6.6 18.907L9.068 20.758C9.282 20.919 9.536 21.001 9.792 21.001C9.976 21.001 10.161 20.959 10.333 20.873C10.745 20.667 11 20.253 11 19.793V13.687L16.177 7.647C16.708 7.027 17 6.236 17 5.42ZM15.417 6.995L10.12 13.175C10.042 13.265 9.999 13.381 9.999 13.5V19.791C9.999 19.903 9.927 19.955 9.884 19.977C9.842 19.998 9.756 20.024 9.666 19.957L7.199 18.106C7.074 18.012 6.999 17.862 6.999 17.706V13.499C6.999 13.38 6.957 13.264 6.878 13.174L1.583 6.995C1.207 6.557 1 5.997 1 5.42C1 4.086 2.085 3 3.42 3H13.58C14.914 3 16 4.085 16 5.42C16 5.997 15.793 6.557 15.417 6.995ZM24 19.5C24 19.776 23.776 20 23.5 20H13.5C13.224 20 13 19.776 13 19.5C13 19.224 13.224 19 13.5 19H23.5C23.776 19 24 19.224 24 19.5ZM24 16.5C24 16.776 23.776 17 23.5 17H13.5C13.224 17 13 16.776 13 16.5C13 16.224 13.224 16 13.5 16H23.5C23.776 16 24 16.224 24 16.5ZM24 13.5C24 13.776 23.776 14 23.5 14H14.5C14.224 14 14 13.776 14 13.5C14 13.224 14.224 13 14.5 13H23.5C23.776 13 24 13.224 24 13.5ZM17 10H23.5C23.776 10 24 10.224 24 10.5C24 10.776 23.776 11 23.5 11H17C16.724 11 16.5 10.776 16.5 10.5C16.5 10.224 16.724 10 17 10Z" fill="#6B7280"/>
            </svg>
          </button>
          <button type="button">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M20.4492 19.7432L16.5428 15.8368C17.7418 14.4696 18.4033 12.7397 18.4033 10.9043C18.4033 8.90088 17.623 7.01758 16.2065 5.60107C14.79 4.18457 12.9067 3.4043 10.9033 3.4043C8.8999 3.4043 7.0166 4.18457 5.6001 5.60107C4.18359 7.01758 3.40332 8.90088 3.40332 10.9043C3.40332 12.9077 4.18359 14.791 5.6001 16.2075C7.0166 17.624 8.8999 18.4043 10.9033 18.4043C12.7387 18.4043 14.4686 17.7428 15.8358 16.5438L19.7422 20.4502C19.8398 20.5479 19.9678 20.5967 20.0957 20.5967C20.2236 20.5967 20.3516 20.5479 20.4492 20.4502C20.6445 20.2549 20.6445 19.9385 20.4492 19.7432ZM6.30713 15.5005C5.07959 14.2727 4.40332 12.6404 4.40332 10.9043C4.40332 9.16821 5.07959 7.53589 6.30713 6.30811C7.53491 5.08057 9.16724 4.4043 10.9033 4.4043C12.6394 4.4043 14.2717 5.08057 15.4995 6.30811C16.7271 7.53589 17.4033 9.16821 17.4033 10.9043C17.4033 12.6404 16.7271 14.2727 15.4995 15.5005C14.2717 16.728 12.6394 17.4043 10.9033 17.4043C9.16724 17.4043 7.53491 16.728 6.30713 15.5005Z" fill="#6B7280"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="livechat-body-wrap">
        <div className="livechat-body" ref={bodyRef}>
        {loading ? (
          <div className="livechat-state">กำลังโหลดข้อความ...</div>
        ) : error ? (
          <div className="livechat-state error">{error}</div>
        ) : items.length === 0 ? (
          <div className="livechat-state">ยังไม่มีข้อความ</div>
        ) : (
          <>
            {loadingOlder ? (
              <div className="livechat-state">กำลังโหลดข้อความ...</div>
            ) : null}

            {items.map((item, idx) => {
              if (item.type === "day") {
                return (
                  <div key={item.key} className="chat-day-separator">
                    <span>{item.label}</span>
                  </div>
                );
              }

              const msg = item.data;
              const isSystem =
                msg?.senderType === "system" || msg?.direction === "system";

              if (isSystem) {
                return (
                  <div key={item.key} className="chat-system-row">
                    <div className="chat-system-line" />
                    <div className="chat-system-content">
                      <span className="chat-system-time">
                        {formatTime(msg?.sentAt)}
                      </span>
                      <span className="chat-system-text">
                        {msg?.text || ""}
                      </span>
                    </div>
                    <div className="chat-system-line" />
                  </div>
                );
              }

              const isAgent =
                msg?.senderType === "agent" || msg?.direction === "out";
              const agentName = getUserDisplayName(msg?.senderUser, "Agent");
              const senderName = isAgent
                ? agentName
                : conversation?.customerName || "Customer";

              const currentMinuteKey = getMinuteKey(msg?.sentAt);
              const prevItem = items[idx - 1];
              const prevMsg = prevItem?.type === "message" ? prevItem.data : null;
              const prevIsAgent = prevMsg
                ? prevMsg?.senderType === "agent" || prevMsg?.direction === "out"
                : null;
              const prevMinuteKey = prevMsg ? getMinuteKey(prevMsg?.sentAt) : "";
              const prevIsSystem =
                prevMsg?.senderType === "system" || prevMsg?.direction === "system";
              const isSameSender =
                !!prevMsg && getMessageSenderKey(prevMsg) === getMessageSenderKey(msg);

              const hideMeta =
                !!prevMsg &&
                !prevIsSystem &&
                prevIsAgent === isAgent &&
                isSameSender &&
                prevMinuteKey === currentMinuteKey;

              const customerAvatar = conversation?.customerAvatar || "";
              const agentAvatar = msg?.senderUser?.imageUrl || "";

              return (
                <div
                  key={item.key}
                  className={isAgent ? "chat-row right" : "chat-row left"}
                >
                  {!isAgent && (
                    <div className="chat-avatar-slot">
                      {!hideMeta && (
                        <div className="chat-avatar-sm">
                          {customerAvatar ? (
                            <img
                              src={customerAvatar}
                              alt={senderName}
                              onError={(e) => {
                                e.currentTarget.src = "/image/no_image.jpg";
                              }}
                            />
                          ) : (
                            <img src="/image/no_image.jpg" alt={senderName} />
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="chat-content">
                    {!hideMeta && (
                      <div className={isAgent ? "chat-meta right" : "chat-meta left"}>
                        <span className="chat-sender-name">
                          {senderName}
                        </span>
                        <span className="chat-time">{formatTime(msg?.sentAt)}</span>
                      </div>
                    )}

                    <div
                      className={isAgent ? "msg-bubble agent" : "msg-bubble customer"}
                    >
                      <div className="msg-text">{msg?.text || ""}</div>
                    </div>
                  </div>

                  {isAgent && (
                    <div className="chat-avatar-slot agent">
                      {!hideMeta && (
                        <div className="chat-avatar-sm">
                          {agentAvatar ? (
                            <img
                              src={agentAvatar}
                              alt={senderName}
                              onError={(e) => {
                                e.currentTarget.src = "/image/no_image.jpg";
                              }}
                            />
                          ) : (
                            <img src="/image/no_image.jpg" alt={senderName} />
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        <div ref={bottomRef} />
      </div>

      {showJumpToLatest ? (
        <button
          type="button"
          className={`jump-to-latest-button ${
            isChatScrolling ? "is-scrolling" : ""
          }`}
          onClick={() => scrollToLatest("smooth")}
          aria-label="Jump to latest message"
          title="Jump to latest message"
        >
          <svg
            width="40"
            height="40"
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect
              x="39.5"
              y="0.5"
              width="39"
              height="39"
              rx="19.5"
              transform="rotate(90 39.5 0.5)"
              fill="white"
            />
            <rect
              x="39.5"
              y="0.5"
              width="39"
              height="39"
              rx="19.5"
              transform="rotate(90 39.5 0.5)"
              stroke="#D1D5DB"
            />
            <path
              d="M20.7193 30.707L27.7193 23.707C27.9014 23.5184 28.0022 23.2658 28 23.0036C27.9977 22.7414 27.8925 22.4906 27.7071 22.3052C27.5217 22.1198 27.2709 22.0146 27.0087 22.0123C26.7465 22.01 26.4939 22.1108 26.3053 22.293L21.0123 27.586V10C21.0123 9.73478 20.9069 9.48043 20.7194 9.29289C20.5319 9.10536 20.2775 9 20.0123 9C19.7471 9 19.4927 9.10536 19.3052 9.29289C19.1176 9.48043 19.0123 9.73478 19.0123 10V27.586L13.7193 22.293C13.627 22.1975 13.5167 22.1213 13.3947 22.0689C13.2727 22.0165 13.1415 21.9889 13.0087 21.9877C12.8759 21.9866 12.7442 22.0119 12.6213 22.0622C12.4984 22.1125 12.3868 22.1867 12.2929 22.2806C12.199 22.3745 12.1247 22.4861 12.0745 22.609C12.0242 22.7319 11.9989 22.8636 12 22.9964C12.0012 23.1292 12.0288 23.2604 12.0812 23.3824C12.1336 23.5044 12.2098 23.6148 12.3053 23.707L19.3053 30.707C19.4928 30.8945 19.7471 30.9998 20.0123 30.9998C20.2775 30.9998 20.5318 30.8945 20.7193 30.707Z"
              fill="#33475B"
            />
          </svg>
        </button>
      ) : null}
      </div>

      <div className="livechat-footer">
        <div className="button-time">
          {isActiveByMe ? (
            <>
              <button
                type="button"
                className="button-done"
                onClick={handleDoneChat}
                disabled={ending}
              >
                {ending ? "Finishing..." : "Done"}
              </button>

              <div className="message">
                Switch to Bot in{" "}
                <span className="text-[#F04438] font-bold">
                  {formatCountdown(session?.remainingSeconds || 0)}
                </span>
              </div>

              <button
                type="button"
                className="adding-time"
                onClick={handleExtendChat}
                disabled={extending}
              >
                {extending ? "Adding..." : "30 Min"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="button-start"
                onClick={handleStartChat}
                disabled={starting || isLockedByOther}
              >
                {starting ? "Starting..." : "Start Chat"}
              </button>

              <div className="message pl-5">
                {isLockedByOther
                  ? lockedByOtherMessage
                  : isInitialWaiting
                    ? initialWaitingMessage
                    : afterDoneWaitingMessage}
              </div>
            </>
          )}
        </div>

        {(isActiveByMe || isPostChatWaiting || isLockedByOther) && (
          <div className="input-send">
            <input
              ref={inputRef}
              className="livechat-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isActiveByMe
                  ? "พิมพ์ข้อความ..."
                  : 'Click "Start Chat" to start chatting with the user'
              }
              disabled={sending || !isActiveByMe}
            />

            <button
              type="button"
              onClick={handleSend}
              disabled={sending || !text.trim() || !isActiveByMe}
              className="sending-button"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M22.1012 10.5616L2.75289 1.12336C2.58649 1.04219 2.40377 1 2.21862 1C1.5456 1 1 1.5456 1 2.21862V2.25379C1 2.41731 1.02005 2.58022 1.05971 2.73886L2.91568 10.1627C2.96637 10.3655 3.13782 10.5153 3.34554 10.5384L11.5031 11.4448C11.786 11.4762 12 11.7153 12 12C12 12.2847 11.786 12.5238 11.5031 12.5552L3.34554 13.4616C3.13782 13.4847 2.96637 13.6345 2.91568 13.8373L1.05971 21.2611C1.02005 21.4198 1 21.5827 1 21.7462V21.7814C1 22.4544 1.5456 23 2.21862 23C2.40377 23 2.58649 22.9578 2.75289 22.8766L22.1012 13.4384C22.6511 13.1702 23 12.6119 23 12C23 11.3881 22.6511 10.8298 22.1012 10.5616Z"
                  fill="currentColor"
                />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
