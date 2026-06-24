//app/platforms/[platformId]/page.jsx
"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  useRouter,
  useParams,
  usePathname,
  useSearchParams,
} from "next/navigation";
import "./platforms.css";
import LiveChat from "@/app/components/LiveChat";
import ConversationInfo from "@/app/components/ConversationInfo";
import { io } from "socket.io-client";
import PageLoading from "@/app/components/PageLoading";
import { useAppShell } from "@/app/context/AppShellContext";
import { redirectToLogin } from "@/app/utils/sessionRedirect";

const REALTIME_CONVERSATION_SYNC_DELAY_MS = 350;
const CONVERSATION_FALLBACK_SYNC_MS = 10000;

function getTimeMs(value) {
  if (!value) return 0;

  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(date) {
  const d = startOfDay(date);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isSameWeek(a, b) {
  return startOfWeek(a).getTime() === startOfWeek(b).getTime();
}

export default function PlatformsPage() {
  const router = useRouter();
  const params = useParams();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const platformId = params?.platformId;
  const activeConversationId = searchParams.get("conversation") || "";
  const filterPopupRef = useRef(null);
  const conversationRefreshTimerRef = useRef(null);

  const [user, setUser] = useState(null);
  const [currentPlatform, setCurrentPlatform] = useState(null);
  const [loading, setLoading] = useState(true);

  const [conversations, setConversations] = useState([]);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [timePriority, setTimePriority] = useState(false);
  const [activeListTab, setActiveListTab] = useState("all");
  const [filterOpen,setFilterOpen] = useState(false);
  const { setCurrentChannelName } = useAppShell();

  const handleUnauthorized = useCallback((reason = "") => {
    redirectToLogin(router, reason);
  }, [router]);
  
  const isUnreadConversation = (item) => {
    return Number(item?.unreadCount || 0) > 0;
  };

  const loadConversations = useCallback(async ({ showLoading = true } = {}) => {
    if (!platformId) return;

    try {
      if (showLoading) setConversationLoading(true);

      const res = await fetch(
        `/api/platforms/${platformId}/conversations?status=open`,
        {
          credentials: "include",
          cache: "no-store",
        },
      );

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleUnauthorized(data?.reason);
        return;
      }

      if (!res.ok) {
        console.error("load conversations failed", data);
        return;
      }

      const rows = Array.isArray(data?.conversations) ? data.conversations : [];
      setConversations(rows);
    } catch (err) {
      console.error(err);
    } finally {
      if (showLoading) setConversationLoading(false);
    }
  }, [platformId, handleUnauthorized]);

  const scheduleConversationSync = useCallback(() => {
    if (conversationRefreshTimerRef.current) {
      clearTimeout(conversationRefreshTimerRef.current);
    }

    conversationRefreshTimerRef.current = setTimeout(() => {
      conversationRefreshTimerRef.current = null;
      loadConversations({ showLoading: false });
    }, REALTIME_CONVERSATION_SYNC_DELAY_MS);
  }, [loadConversations]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (filterPopupRef.current && !filterPopupRef.current.contains(e.target)) {
        setFilterOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);
  
  useEffect(() => {
    if (currentPlatform?.name) {
      setCurrentChannelName(currentPlatform.name);
    }
  }, [currentPlatform, setCurrentChannelName]);

  useEffect(() => {
    (async () => {
      try {
        if (!platformId) {
          router.replace("/selectPlatforms");
          return;
        }

        const [userRes, platformsRes] = await Promise.all([
          fetch("/api/auth/me", {
            credentials: "include",
          }),
          fetch("/api/platforms", {
            credentials: "include",
          }),
        ]);

        const userData = await userRes.json().catch(() => ({}));
        const platformsData = await platformsRes.json().catch(() => ({}));

        if (!userRes.ok || !userData?.user) {
          handleUnauthorized(userData?.reason);
          return;
        }

        const accessiblePlatforms = platformsData?.platforms || [];

        const found = accessiblePlatforms.find(
          (p) => String(p._id) === String(platformId),
        );

        if (!found) {
          alert("คุณไม่มีสิทธิ์เข้าถึง platform นี้");
          router.replace("/selectPlatforms");
          return;
        }

        setUser(userData.user);
        setCurrentPlatform(found);
      } catch (err) {
        console.error(err);
        router.replace("/selectPlatforms");
      } finally {
        setLoading(false);
      }
    })();
  }, [platformId, router]);

  useEffect(() => {
    if (!platformId || loading) return;

    loadConversations();
  }, [platformId, loading, loadConversations]);

  useEffect(() => {
    if (!platformId || loading) return;

    const syncWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      loadConversations({ showLoading: false });
    };

    const timer = setInterval(syncWhenVisible, CONVERSATION_FALLBACK_SYNC_MS);

    document.addEventListener("visibilitychange", syncWhenVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, [platformId, loading, loadConversations]);

  useEffect(() => {
    if (!platformId || loading) return;

    const socket = io({
      withCredentials: true,
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("[socket:platform:connect]", {
        socketId: socket.id,
        platformId,
      });
      socket.emit("join:platform", {
        platformId,
      });
      loadConversations({ showLoading: false });
    });

    socket.on("connect_error", (err) => {
      console.error("[socket:platform:connect_error]", {
        message: err?.message || "",
        platformId,
      });
    });

    socket.on("disconnect", (reason) => {
      console.warn("[socket:platform:disconnect]", {
        reason,
        platformId,
      });
    });

    socket.on("auth:error", ({ reason } = {}) => {
      console.error("[socket:platform:auth_error]", { platformId });
      handleUnauthorized(reason);
    });

    socket.on("session:replaced", ({ reason } = {}) => {
      handleUnauthorized(reason || "session_replaced");
    });

    socket.on("platform:conversation:summary:update", ({ platformId: incomingPlatformId, conversation }) => {
      console.log("[socket:platform:event]", {
        incomingPlatformId,
        conversationId: conversation?._id || "",
      });
      if (String(incomingPlatformId) !== String(platformId)) return;
      if (!conversation?._id) return;

      upsertConversationItem(conversation);
      scheduleConversationSync();
    });

    return () => {
      if (conversationRefreshTimerRef.current) {
        clearTimeout(conversationRefreshTimerRef.current);
        conversationRefreshTimerRef.current = null;
      }

      socket.emit("leave:platform", {
        platformId,
      });
      socket.disconnect();
    };
  }, [platformId, loading, handleUnauthorized, loadConversations, scheduleConversationSync]);

  const allowedChannelTypes = useMemo(() => {
    return new Set(
      Array.isArray(user?.channels)
        ? user.channels.map((x) => String(x || "").toLowerCase())
        : []
    );
  }, [user]);

  const filteredByChannelConversations = useMemo(() => {
    if (!allowedChannelTypes.size) return [];
    return conversations.filter((item) => {
      const channelType = String(item?.channelType || "").toLowerCase();
      return allowedChannelTypes.has(channelType);
    });
  }, [conversations, allowedChannelTypes]);

  
  const selectedConversation = useMemo(() => {
    return filteredByChannelConversations.find(
      (item) => String(item._id) === String(activeConversationId),
    ) || null;
  }, [filteredByChannelConversations, activeConversationId]);
  const sortedConversations = useMemo(() => {
    const rows = [...filteredByChannelConversations];

    rows.sort((a, b) => {
      const aTime = a?.lastMessageAt
        ? new Date(a.lastMessageAt).getTime()
        : 0;

      const bTime = b?.lastMessageAt
        ? new Date(b.lastMessageAt).getTime()
        : 0;

      if (timePriority === true) {
        return aTime - bTime; // เก่าสุดก่อน
      }

      return bTime - aTime; // ใหม่สุดก่อน
    });

    return rows;
  }, [filteredByChannelConversations, timePriority]);

  const visibleConversations = useMemo(() => {
    if (activeListTab === "unread") {
      return sortedConversations.filter(isUnreadConversation);
    }

    return sortedConversations;
  }, [sortedConversations, activeListTab]);

  // const unreadConversationCount = useMemo(() => {
  //   return conversations.filter(isUnreadConversation).length;
  // }, [conversations]);

  const patchConversationItem = (conversationId, patchOrUpdater) => {
    setConversations((prev) =>
      prev.map((item) => {
        if (String(item._id) !== String(conversationId)) {
          return item;
        }

        if (typeof patchOrUpdater === "function") {
          return patchOrUpdater(item);
        }

        return {
          ...item,
          ...patchOrUpdater,
        };
      }),
    );
  };
  const upsertConversationItem = (nextConversation) => {
    if (!nextConversation?._id) return;

    setConversations((prev) => {
      const exists = prev.some(
        (item) => String(item._id) === String(nextConversation._id)
      );

      let nextRows;

      if (exists) {
        nextRows = prev.map((item) => {
          if (String(item._id) !== String(nextConversation._id)) {
            return item;
          }

          const hasFollowUpdate =
            typeof nextConversation.isFollowing === "boolean";
          const hasFreshSummary =
            getTimeMs(nextConversation.lastMessageAt) >= getTimeMs(item.lastMessageAt);

          if (!hasFreshSummary && !hasFollowUpdate) {
            return item;
          }

          return {
            ...item,
            ...(hasFreshSummary ? nextConversation : {}),
            isFollowing: hasFollowUpdate
              ? nextConversation.isFollowing
              : item.isFollowing,
          };
        });
      } else {
        nextRows = [nextConversation, ...prev];
      }

      nextRows.sort((a, b) => {
        const aTime = a?.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bTime = b?.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return bTime - aTime;
      });

      return nextRows;
    });
  };

  const openConversation = (conversationId) => {
    if (String(activeConversationId) === String(conversationId)) return;

    const next = new URLSearchParams(searchParams.toString());
    next.set("conversation", conversationId);
    router.replace(`${pathname}?${next.toString()}`);
  };

  const getChannelIcon = (channelType) => {
    const t = String(channelType || "").toLowerCase();
    if (t === "line") return "/image/line_icon.png";
    if (t === "facebook" || t === "messenger") {
      return "/image/messenger_icon.png";
    }
    return "/image/line_icon.png";
  };

  const formatConversationTime = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";

    const now = new Date();

    if (isSameDay(d, now)) {
      return d.toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    const weekday = d.toLocaleDateString("en-US", { weekday: "short" });

    if (isSameWeek(d, now)) {
      return weekday;
    }

    const day = d.toLocaleDateString("en-US", { day: "numeric" });

    if (d.getFullYear() !== now.getFullYear()) {
      const month = d.toLocaleDateString("en-US", { month: "short" });
      const year = d.toLocaleDateString("en-US", { year: "numeric" });
      return `${day} ${weekday} ${month} ${year}`;
    }

    if (d.getMonth() !== now.getMonth()) {
      const month = d.toLocaleDateString("en-US", { month: "short" });
      return `${day} ${weekday} ${month}`;
    }

    return `${day} ${weekday}`;
  };

  const formatConversationPreview = (item) => {
    const text = String(item?.lastMessageText || "").trim();
    if (!text) return "";

    const isAgentMessage =
      item?.lastMessageSenderType === "agent" ||
      item?.lastMessageDirection === "out";

    return isAgentMessage ? `คุณ : ${text}` : text;
  };


  return (
    <div className="platform-page">
      {loading ? <PageLoading /> : null}

      {/* <LeftMenu /> */}

      <div className="platform-main">
        <div className={`chat-layout ${selectedConversation ? "has-info" : "no-info"}`}>
          <aside className="conversation-sidebar">
            <div className="p-3.5">
              <div className="conversation-sidebar-header">
                <div className="button-header">
                  <button
                    className={`chat-tab ${activeListTab === "all" ? "active" : ""}`}
                    onClick={() => setActiveListTab("all")}
                  >
                    All Chat
                  </button>

                  <button
                    className={`chat-tab ${activeListTab === "unread" ? "active" : ""}`}
                    onClick={() => setActiveListTab("unread")}
                  >
                    Unread
                  </button>

                  <div className="filter-popup-wrap" ref={filterPopupRef}>
                    <button
                      type="button"
                      className="filtered"
                      onClick={() => setFilterOpen((v) => !v)}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <g clipPath="url(#clip0_25898_578)">
                          <path fillRule="evenodd" clipRule="evenodd" d="M7.12432 6.59955C6.85789 7.63464 5.91827 8.39951 4.79997 8.39951C3.47451 8.39951 2.40002 7.32503 2.40002 5.99956C2.40002 4.67409 3.47451 3.59961 4.79997 3.59961C5.91827 3.59961 6.85789 4.36447 7.12432 5.39957H23.4C23.7312 5.39957 23.9999 5.66816 23.9999 5.99956C23.9999 6.33096 23.7312 6.59955 23.4 6.59955H7.12432ZM5.99995 5.99956C5.99995 6.66236 5.46264 7.19953 4.79997 7.19953C4.1373 7.19953 3.6 6.66223 3.6 5.99956C3.6 5.33689 4.1373 4.79958 4.79997 4.79958C5.46264 4.79958 5.99995 5.33676 5.99995 5.99956Z" fill="#6B7280"/>
                          <path d="M0.599987 6.59939H2.47555C2.42616 6.40767 2.39995 6.20657 2.39995 5.9994C2.39995 5.79223 2.42616 5.59114 2.47555 5.39941H0.599987C0.268589 5.39941 0 5.668 0 5.9994C0 6.3308 0.268589 6.59939 0.599987 6.59939Z" fill="#6B7280"/>
                          <path fillRule="evenodd" clipRule="evenodd" d="M14.3243 17.3996C14.0579 16.3645 13.1182 15.5996 12 15.5996C10.8818 15.5996 9.94196 16.3645 9.67565 17.3996H0.599987C0.268589 17.3996 0 17.6683 0 17.9996C0 18.3308 0.268589 18.5995 0.599987 18.5995H9.67552C9.94196 19.6346 10.8817 20.3995 11.9999 20.3995C13.118 20.3995 14.0579 19.6346 14.3242 18.5995H23.3998C23.731 18.5995 23.9997 18.3308 23.9997 17.9996C23.9997 17.6683 23.731 17.3996 23.3998 17.3996H14.3243ZM12 19.1995C12.6628 19.1995 13.2 18.6624 13.2 17.9996C13.2 17.3368 12.6628 16.7996 12 16.7996C11.3372 16.7996 10.8 17.3368 10.8 17.9996C10.8 18.6624 11.3372 19.1995 12 19.1995Z" fill="#6B7280"/>
                          <path fillRule="evenodd" clipRule="evenodd" d="M21.5243 11.3996C21.2579 10.3645 20.3181 9.59961 19.2 9.59961C18.0818 9.59961 17.1419 10.3645 16.8756 11.3996H0.599987C0.268589 11.3996 0 11.6683 0 11.9996C0 12.3308 0.268589 12.5995 0.599987 12.5995H16.8756C17.1421 13.6346 18.0818 14.3995 19.2 14.3995C20.3181 14.3995 21.258 13.6346 21.5243 12.5995H23.3999C23.7312 12.5995 23.9999 12.3308 23.9999 11.9996C23.9999 11.6683 23.7312 11.3996 23.3999 11.3996H21.5243ZM19.2 13.1995C19.8628 13.1995 20.3999 12.6624 20.3999 11.9996C20.3999 11.3368 19.8626 10.7996 19.2 10.7996C18.5372 10.7996 18 11.3368 18 11.9996C18 12.6624 18.5372 13.1995 19.2 13.1995Z" fill="#6B7280"/>
                        </g>
                        <defs>
                          <clipPath id="clip0_25898_578">
                            <rect width="24" height="24" fill="white"/>
                          </clipPath>
                        </defs>
                      </svg>
                    </button>
                    {filterOpen && (
                      <div className="filter-popup-panel">
                        <div className="filter-popup-arrow" />
                        <div className="filter-popup-item">test 1</div>
                        <div className="filter-popup-item">test 2</div>
                        <div className="filter-popup-item">test 3</div>
                      </div>
                    )}
                   </div>
                </div>
                <button className="sorted"
                  onClick={() => setTimePriority((v) => !v)}
                >
                {timePriority 
                  ?(
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M2.78025 7.24455L3.75 6.2748L3.75 19.498C3.75 19.697 3.82902 19.8877 3.96967 20.0284C4.11032 20.169 4.30109 20.248 4.5 20.248C4.69891 20.248 4.88968 20.169 5.03033 20.0284C5.17098 19.8877 5.25 19.697 5.25 19.498L5.25 6.2748L6.21975 7.24455C6.3612 7.38117 6.55065 7.45676 6.7473 7.45505C6.94395 7.45334 7.13206 7.37447 7.27111 7.23541C7.41017 7.09635 7.48905 6.90825 7.49076 6.7116C7.49246 6.51495 7.41687 6.3255 7.28025 6.18405L5.03025 3.93405C4.8896 3.79344 4.69887 3.71446 4.5 3.71446C4.30113 3.71446 4.1104 3.79344 3.96975 3.93405L1.71975 6.18405C1.58313 6.3255 1.50754 6.51495 1.50924 6.7116C1.51095 6.90825 1.58983 7.09635 1.72889 7.23541C1.86794 7.37447 2.05605 7.45334 2.2527 7.45505C2.44935 7.45676 2.6388 7.38117 2.78025 7.24455Z" fill="#6B7280"/>
                      <path d="M22 4H10.75C10.5511 4 10.3603 4.07902 10.2197 4.21967C10.079 4.36032 10 4.55109 10 4.75C10 4.94891 10.079 5.13968 10.2197 5.28033C10.3603 5.42098 10.5511 5.5 10.75 5.5H22C22.1989 5.5 22.3897 5.42098 22.5303 5.28033C22.671 5.13968 22.75 4.94891 22.75 4.75C22.75 4.55109 22.671 4.36032 22.5303 4.21967C22.3897 4.07902 22.1989 4 22 4Z" fill="#6B7280"/>
                      <path d="M10.75 10H19.75C19.9489 10 20.1397 9.92098 20.2803 9.78033C20.421 9.63968 20.5 9.44891 20.5 9.25C20.5 9.05109 20.421 8.86032 20.2803 8.71967C20.1397 8.57902 19.9489 8.5 19.75 8.5H10.75C10.5511 8.5 10.3603 8.57902 10.2197 8.71967C10.079 8.86032 10 9.05109 10 9.25C10 9.44891 10.079 9.63968 10.2197 9.78033C10.3603 9.92098 10.5511 10 10.75 10Z" fill="#6B7280"/>
                      <path d="M10.75 14.5H17.5C17.6989 14.5 17.8897 14.421 18.0303 14.2803C18.171 14.1397 18.25 13.9489 18.25 13.75C18.25 13.5511 18.171 13.3603 18.0303 13.2197C17.8897 13.079 17.6989 13 17.5 13H10.75C10.5511 13 10.3603 13.079 10.2197 13.2197C10.079 13.3603 10 13.5511 10 13.75C10 13.9489 10.079 14.1397 10.2197 14.2803C10.3603 14.421 10.5511 14.5 10.75 14.5Z" fill="#6B7280"/>
                      <path d="M10.75 19H14.5C14.6989 19 14.8897 18.921 15.0303 18.7803C15.171 18.6397 15.25 18.4489 15.25 18.25C15.25 18.0511 15.171 17.8603 15.0303 17.7197C14.8897 17.579 14.6989 17.5 14.5 17.5H10.75C10.5511 17.5 10.3603 17.579 10.2197 17.7197C10.079 17.8603 10 18.0511 10 18.25C10 18.4489 10.079 18.6397 10.2197 18.7803C10.3603 18.921 10.5511 19 10.75 19Z" fill="#6B7280"/>
                    </svg>
                  )
                  :(
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6.21969 16.7193L5.24994 17.6891V4.46582C5.24994 4.26691 5.17092 4.07614 5.03027 3.93549C4.88962 3.79484 4.69885 3.71582 4.49994 3.71582C4.30103 3.71582 4.11026 3.79484 3.96961 3.93549C3.82896 4.07614 3.74994 4.26691 3.74994 4.46582V17.6891L2.78019 16.7193C2.63874 16.5827 2.44929 16.5071 2.25264 16.5088C2.05599 16.5105 1.86788 16.5894 1.72883 16.7285C1.58977 16.8675 1.51089 17.0556 1.50918 17.2523C1.50747 17.4489 1.58307 17.6384 1.71969 17.7798L3.96969 20.0298C4.11034 20.1704 4.30107 20.2494 4.49994 20.2494C4.69881 20.2494 4.88954 20.1704 5.03019 20.0298L7.28019 17.7798C7.41681 17.6384 7.4924 17.4489 7.49069 17.2523C7.48899 17.0556 7.41011 16.8675 7.27105 16.7285C7.132 16.5894 6.94389 16.5105 6.74724 16.5088C6.55059 16.5071 6.36114 16.5827 6.21969 16.7193Z" fill="#6B7280"/>
                      <path d="M10.5 15H19.5C19.6989 15 19.8897 14.921 20.0303 14.7803C20.171 14.6397 20.25 14.4489 20.25 14.25C20.25 14.0511 20.171 13.8603 20.0303 13.7197C19.8897 13.579 19.6989 13.5 19.5 13.5H10.5C10.3011 13.5 10.1103 13.579 9.96967 13.7197C9.82902 13.8603 9.75 14.0511 9.75 14.25C9.75 14.4489 9.82902 14.6397 9.96967 14.7803C10.1103 14.921 10.3011 15 10.5 15Z" fill="#6B7280"/>
                      <path d="M21.75 18H10.5C10.3011 18 10.1103 18.079 9.96967 18.2197C9.82902 18.3603 9.75 18.5511 9.75 18.75C9.75 18.9489 9.82902 19.1397 9.96967 19.2803C10.1103 19.421 10.3011 19.5 10.5 19.5H21.75C21.9489 19.5 22.1397 19.421 22.2803 19.2803C22.421 19.1397 22.5 18.9489 22.5 18.75C22.5 18.5511 22.421 18.3603 22.2803 18.2197C22.1397 18.079 21.9489 18 21.75 18Z" fill="#6B7280"/>
                      <path d="M10.5 10.5H17.25C17.4489 10.5 17.6397 10.421 17.7803 10.2803C17.921 10.1397 18 9.94891 18 9.75C18 9.55109 17.921 9.36032 17.7803 9.21967C17.6397 9.07902 17.4489 9 17.25 9H10.5C10.3011 9 10.1103 9.07902 9.96967 9.21967C9.82902 9.36032 9.75 9.55109 9.75 9.75C9.75 9.94891 9.82902 10.1397 9.96967 10.2803C10.1103 10.421 10.3011 10.5 10.5 10.5Z" fill="#6B7280"/>
                      <path d="M10.5 6H14.25C14.4489 6 14.6397 5.92098 14.7803 5.78033C14.921 5.63968 15 5.44891 15 5.25C15 5.05109 14.921 4.86032 14.7803 4.71967C14.6397 4.57902 14.4489 4.5 14.25 4.5H10.5C10.3011 4.5 10.1103 4.57902 9.96967 4.71967C9.82902 4.86032 9.75 5.05109 9.75 5.25C9.75 5.44891 9.82902 5.63968 9.96967 5.78033C10.1103 5.92098 10.3011 6 10.5 6Z" fill="#6B7280"/>
                    </svg>
                  )
                }
                </button>
              </div>

              <div className="conversation-search-wrap">
                <input
                  type="text"
                  className="conversation-search"
                  placeholder="Search"
                />

                <span className="conversation-search-icon" aria-hidden="true">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M20.4497 19.7432L16.5433 15.8368C17.7423 14.4696 18.4038 12.7397 18.4038 10.9043C18.4038 8.90088 17.6235 7.01758 16.207 5.60107C14.7905 4.18457 12.9072 3.4043 10.9038 3.4043C8.90039 3.4043 7.01709 4.18457 5.60059 5.60107C4.18408 7.01758 3.40381 8.90088 3.40381 10.9043C3.40381 12.9077 4.18408 14.791 5.60059 16.2075C7.01709 17.624 8.90039 18.4043 10.9038 18.4043C12.7392 18.4043 14.4691 17.7428 15.8363 16.5438L19.7427 20.4502C19.8403 20.5479 19.9683 20.5967 20.0962 20.5967C20.2241 20.5967 20.3521 20.5479 20.4497 20.4502C20.645 20.2549 20.645 19.9385 20.4497 19.7432ZM6.30762 15.5005C5.08008 14.2727 4.40381 12.6404 4.40381 10.9043C4.40381 9.16821 5.08008 7.53589 6.30762 6.30811C7.5354 5.08057 9.16772 4.4043 10.9038 4.4043C12.6399 4.4043 14.2722 5.08057 15.5 6.30811C16.7275 7.53589 17.4038 9.16821 17.4038 10.9043C17.4038 12.6404 16.7275 14.2727 15.5 15.5005C14.2722 16.728 12.6399 17.4043 10.9038 17.4043C9.16772 17.4043 7.5354 16.728 6.30762 15.5005Z"
                      fill="#6B7280"
                    />
                  </svg>
                </span>
              </div>
            </div>

            <div className="conversation-list">
              {conversationLoading ? (
                <></>
              ) : visibleConversations.length === 0 ? (
                <div className="conversation-empty">
                  {activeListTab === "unread"
                    ? "ยังไม่มีห้องแชทที่ยังไม่ได้ตอบ"
                    : "ยังไม่มีห้องแชท"}
                </div>
              ) : (
                visibleConversations.map((item) => {
                  const isActive =
                    String(item._id) === String(activeConversationId);

                  return (
                    <button
                      key={item._id}
                      type="button"
                      className={`conversation-item ${isActive ? "active" : ""}`}
                      onClick={() => openConversation(item._id)}
                    >
                      <div className="conversation-avatar-wrap">
                        {item.customerAvatar 
                          ?(
                            <img
                              src={item.customerAvatar}
                              alt={item.customerName}
                              className="conversation-avatar"
                              onError={(e) => {
                                e.currentTarget.src = "/image/no_image.jpg";
                              }}
                            />
                          ):(
                            <img
                              src="/image/no_image.jpg"
                              alt={item.customerName}
                              className="conversation-avatar"
                            />
                          )
                        }
                        
                        <img
                          src={getChannelIcon(item.channelType)}
                          alt={item.channelType}
                          className="conversation-channel-icon"
                        />
                      </div>

                      <div className="conversation-body">
                        <div className="conversation-top">
                          <div className="conversation-name">
                            {item.customerName}
                          </div>
                          <div className="conversation-time">
                            {formatConversationTime(item.lastMessageAt)}
                          </div>
                        </div>
                        <div className="conversation-middle">
                          <div className="conversation-last-text">
                            {/* {item.lastMessageText} */}
                            {formatConversationPreview(item)}
                          </div>
                          {item.unreadCount > 0 ? (
                            <span className="conversation-unread">
                              {item.unreadCount}
                            </span>
                          ) : null}
                        </div>
                        <div className="conversation-tags">
                          {item.isFollowing ? (
                            <span className="conversation-following-tag">
                              Following
                            </span>
                          ) : null}
                          <span className={`conversation-status 
                          ${item.status === "queue"
                            ?"bg-[#FFF6E9] text-[#DB9010]"
                            :"bg-[#EDF6EB] text-[#47A836]"
                          }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section className="chat-main-panel">
            {!selectedConversation ? (
              <div className="chat-placeholder-empty">
                <img
                  src={"/image/start_chat_logo.png"}
                  alt="start_chat_logo"
                  className="chat-empty-logo"
                />
                <span className="text-[44px] text-[#33475B] font-medium">
                  Start Chat
                </span>
              </div>
            ) : (
              <LiveChat
                user={user}
                conversation={selectedConversation}
                platformId={platformId}
                onConversationPatched={patchConversationItem}
                onUnauthorized={handleUnauthorized}
              />
            )}
          </section>

          {selectedConversation && (
            <aside className="chat-info-panel">
              <ConversationInfo
                conversation={selectedConversation}
                onUnauthorized={handleUnauthorized}
              />
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
