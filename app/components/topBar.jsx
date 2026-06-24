//app/components/topBar.jsx
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import "@/app/css/components.css";

const PRESENCE_PING_INTERVAL_MS = 60 * 1000;
const ONLINE_SUMMARY_REFRESH_MS = 30 * 1000;

function OnlineUserAvatar({ item }) {
  const fullName = [item?.firstName, item?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  const fallbackText =
    fullName?.charAt(0)?.toUpperCase() ||
    item?.email?.charAt(0)?.toUpperCase() ||
    "U";

  const imageSrc = item?.imageUrl?.trim() ? item.imageUrl : "";

  return (
    <div
      className="online-user-avatar"
      title={fullName || item?.email || "Online user"}
      aria-label={fullName || item?.email || "Online user"}
    >
      {imageSrc ? (
        <img
          src={imageSrc}
          alt={fullName || item?.email || "Online user"}
          className="online-user-avatar-image"
        />
      ) : (
        <div className="online-user-avatar-fallback">{fallbackText}</div>
      )}
    </div>
  );
}

export default function TopBar({ user,currentChannelName = "",onUserPatched}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [openPlatform,setOpenPlatform] = useState(false);
  const [platforms, setPlatforms] = useState([]);
  const [currentPlatformId, setCurrentPlatformId] = useState("");
  const [chatPopupOpen, setChatPopupOpen] = useState(false);
  const [isChatAvailable, setIsChatAvailable] = useState(
    Boolean(user?.chatAvailability)
  );
  const [chatAvailabilityLoading, setChatAvailabilityLoading] = useState(false);
  const [language, setLanguage] = useState("EN");
  const [onlineUsers, setOnlineUsers] = useState([]);
  const menuRef = useRef(null);
  const platformMenuRef = useRef(null);
  const chatPopupRef = useRef(null);
  const fullName = [user?.firstName, user?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  const displayName =
    fullName || user?.name || user?.email?.split("@")?.[0] || "Unknown User";
  const displayEmail = user?.email || "-";
  const displayRole = user?.role?.name || "-";
  const visibleOnlineUsers = onlineUsers.slice(0, 3);
  const extraOnlineUsersCount = Math.max(onlineUsers.length - 3, 0);
  const src = user?.imageUrl?.trim()
    ? user.imageUrl
    : "/image/no_image.jpg";

  useEffect(() => {
    let cancelled = false;

    const sendPresencePing = async () => {
      try {
        await fetch("/api/auth/ping", {
          method: "POST",
          credentials: "include",
          cache: "no-store",
        });
      } catch (err) {
        console.error("presence ping failed:", err);
      }
    };

    const fetchOnlineUsers = async () => {
      try {
        const res = await fetch("/api/users/online-summary", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok){
          router.push("/login");
        };

        if (!cancelled) {
          setOnlineUsers(Array.isArray(data?.users) ? data.users : []);
        }
      } catch (err) {
        console.error(err);
      }
    };

    sendPresencePing();
    fetchOnlineUsers();

    const pingTimer = setInterval(sendPresencePing, PRESENCE_PING_INTERVAL_MS);
    const timer = setInterval(fetchOnlineUsers, ONLINE_SUMMARY_REFRESH_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendPresencePing();
        fetchOnlineUsers();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(pingTimer);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const savedPlatformId = localStorage.getItem("selectedPlatformId") || "";
    setCurrentPlatformId(savedPlatformId);

    (async () => {
      try {
        const res = await fetch("/api/platforms", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          return;
        }

        if (!cancelled) {
          setPlatforms(Array.isArray(data?.platforms) ? data.platforms : []);
        }
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setIsChatAvailable(Boolean(user?.chatAvailability));
  }, [user?.chatAvailability]);

  useEffect(() => {
    // console.log("USER : ",user);
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }

      if (platformMenuRef.current && !platformMenuRef.current.contains(e.target)) {
        setOpenPlatform(false);
      }

      if (chatPopupRef.current && !chatPopupRef.current.contains(e.target)) {
        setChatPopupOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleProfile = () => {
    setOpen(false);
    router.push("/Profile");
  };

  const changeLanguage = () => {
    setOpen(false);
  };

  const handleSelectPlatforms = () => {
    setOpen(false);
    router.push("/selectPlatforms");
  };

  const handleChangePlatform = (platform) => {
    if (!platform?._id) return;

    localStorage.setItem("selectedPlatformId", String(platform._id));
    localStorage.setItem("selectedPlatformName", platform?.name || "");
    setCurrentPlatformId(String(platform._id));
    setOpenPlatform(false);
    setOpen(false);
    router.push(`/platforms/${platform._id}`);
  };

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Logout failed");
      }

      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error(err);
    }
  };
  const handleToggleChatAvailability = async () => {
    const nextValue = !isChatAvailable;

    try {
      setChatAvailabilityLoading(true);

      const res = await fetch("/api/users/chat-availability", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          chatAvailability: nextValue,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || "Update chat availability failed");
      }

      setIsChatAvailable(Boolean(data?.user?.chatAvailability));

      if (onUserPatched) {
        onUserPatched({
          chatAvailability: data?.user?.chatAvailability,
          chatAvailabilityUpdatedAt: data?.user?.chatAvailabilityUpdatedAt,
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setChatAvailabilityLoading(false);
    }
  };

  function ChatIcon({ isAvailable = true, onClick }) {
    return (
      <button
        type="button"
        className="chat-icon-btn"
        onClick={onClick}
        aria-label="Chat availability"
      >
        <div className="chat-icon-wrap">
          <svg
            width="19"
            height="17"
            viewBox="0 0 19 17"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M18.5 1.5V16.5L14.5 13.5H1.5C0.947 13.5 0.5 13.053 0.5 12.5V1.5C0.5 0.947 0.947 0.5 1.5 0.5H17.5C18.053 0.5 18.5 0.947 18.5 1.5Z"
              stroke="#6B7280"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <span className={`status-badge ${ isAvailable  ? "online" : "offline"}`}>
            <span className="status-dot" />
          </span>
        </div>
      </button>
    );
  }

  return (
    <div className="topbar">
      <div className="top-left">
        <svg
        width="64"
        height="64"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="64" height="64" fill="url(#pattern0_25866_2088)" />
        <defs>
          <pattern
            id="pattern0_25866_2088"
            patternContentUnits="objectBoundingBox"
            width="1"
            height="1"
          >
            <use href="#image0_25866_2088" transform="scale(0.002)" />
          </pattern>
          <image
            id="image0_25866_2088"
            width="500"
            height="500"
            preserveAspectRatio="none"
            href="/image/advice_chat_color.png"
          />
        </defs>
      </svg>
      {currentChannelName ? (
        <div className="selected-channel">
          <div className="channel-pill-wrap" ref={platformMenuRef}>
          <button type="button" className="channel-pill" onClick={()=>{
            setOpenPlatform((v)=>!v);
            setOpen(false);
            setChatPopupOpen(false);
          }}>
            <span className="channel-pill-text">{currentChannelName}</span>
            <svg 
              className={`transition-transform duration-200 ${
                  openPlatform ? "rotate-180" : ""
                }`}
              width="24" 
              height="24" 
              viewBox="0 0 24 24" 
              fill="none" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <path fillRule="evenodd" clipRule="evenodd" d="M16.5303 8.96967C16.8232 9.26256 16.8232 9.73744 16.5303 10.0303L12.5303 14.0303C12.2374 14.3232 11.7626 14.3232 11.4697 14.0303L7.46967 10.0303C7.17678 9.73744 7.17678 9.26256 7.46967 8.96967C7.76256 8.67678 8.23744 8.67678 8.53033 8.96967L12 12.4393L15.4697 8.96967C15.7626 8.67678 16.2374 8.67678 16.5303 8.96967Z" fill="#6B7280"/>
            </svg>
          </button>
          {openPlatform && (
            <div className="channel-dropdown">
              {platforms.length > 0 ? (
                platforms.map((platform) => {
                  const active = String(platform?._id) === String(currentPlatformId);

                  return (
                    <button
                      key={platform._id}
                      type="button"
                      className={`channel-dropdown-item ${active ? "active" : ""}`}
                      onClick={() => handleChangePlatform(platform)}
                    >
                      <span className="channel-dropdown-name">{platform?.name || "-"}</span>
                    </button>
                  );
                })
              ) : (
                <div className="channel-dropdown-empty">No platform</div>
              )}
            </div>
          )}
          </div>
          <div className="chat-availability-wrap" ref={chatPopupRef}>
            <ChatIcon
              isAvailable={isChatAvailable}
              onClick={() => {
                setChatPopupOpen((v) => !v);
                setOpen(false);
              }}
            />

            {chatPopupOpen && (
              <div className="chat-availability-popup">
                <div className="chat-availability-arrow" />

                <div className="chat-availability-title">Chat Availability</div>

                <div className="chat-availability-desc">
                  When you turn chat availability on. You’ll be notified when people
                  send messages or other agent assign chat to you.
                </div>

                <label className="availability-row">
                  <button
                    type="button"
                    className={`availability-switch ${isChatAvailable ? "on" : "off"}`}
                    onClick={handleToggleChatAvailability}
                    aria-pressed={isChatAvailable}
                    disabled={chatAvailabilityLoading}
                  >
                    <span className="availability-switch-knob" />
                  </button>

                  <span className="availability-text">
                    {isChatAvailable ? "Away" : "Disabled"}
                  </span>
                </label>
              </div>
            )}

          </div>
        </div>
        
      ) : (
        <div/>
      )}
    </div>
      <div className="top-right">
        {onlineUsers.length > 0 ? (
          <div
            className="online-users-group"
            aria-label={`Online users: ${onlineUsers.length}`}
          >
            {visibleOnlineUsers.map((item) => (
              <OnlineUserAvatar key={item._id} item={item} />
            ))}

            {extraOnlineUsersCount > 0 ? (
              <div
                className="online-user-more"
                title={`${extraOnlineUsersCount} more online users`}
              >
                +{extraOnlineUsersCount}
              </div>
            ) : null}
          </div>
        ) : null}
        <svg
          className="icon-btn"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 1.25C7.71983 1.25 4.25004 4.71979 4.25004 9V9.7041C4.25004 10.401 4.04375 11.0824 3.65717 11.6622L2.50856 13.3851C1.17547 15.3848 2.19318 18.1028 4.51177 18.7351C5.26738 18.9412 6.02937 19.1155 6.79578 19.2581L6.79768 19.2632C7.56667 21.3151 9.62198 22.75 12 22.75C14.378 22.75 16.4333 21.3151 17.2023 19.2632L17.2042 19.2581C17.9706 19.1155 18.7327 18.9412 19.4883 18.7351C21.8069 18.1028 22.8246 15.3848 21.4915 13.3851L20.3429 11.6622C19.9563 11.0824 19.75 10.401 19.75 9.7041V9C19.75 4.71979 16.2802 1.25 12 1.25ZM15.3764 19.537C13.1335 19.805 10.8664 19.8049 8.62349 19.5369C9.33444 20.5585 10.571 21.25 12 21.25C13.4289 21.25 14.6655 20.5585 15.3764 19.537ZM5.75004 9C5.75004 5.54822 8.54826 2.75 12 2.75C15.4518 2.75 18.25 5.54822 18.25 9V9.7041C18.25 10.6972 18.544 11.668 19.0948 12.4943L20.2434 14.2172C21.0086 15.3649 20.4245 16.925 19.0936 17.288C14.4494 18.5546 9.5507 18.5546 4.90644 17.288C3.57561 16.925 2.99147 15.3649 3.75664 14.2172L4.90524 12.4943C5.45609 11.668 5.75004 10.6972 5.75004 9.7041V9Z"
            fill="currentColor"
          />
        </svg>

        <div className="relative" ref={menuRef}>
          <div
            className="flex justify-center items-center gap-2 cursor-pointer select-none"
            onClick={() => setOpen((v) => !v)}
            role="button"
          >
            <img src={src} alt="profile" className="image-profile" />
            <svg
              className={`transition-transform duration-200 ${
                open ? "rotate-180" : ""
              } text-gray-500 hover:text-gray-900 active:text-blue-600`}
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M16.5303 8.96967C16.8232 9.26256 16.8232 9.73744 16.5303 10.0303L12.5303 14.0303C12.2374 14.3232 11.7626 14.3232 11.4697 14.0303L7.46967 10.0303C7.17678 9.73744 7.17678 9.26256 7.46967 8.96967C7.76256 8.67678 8.23744 8.67678 8.53033 8.96967L12 12.4393L15.4697 8.96967C15.7626 8.67678 16.2374 8.67678 16.5303 8.96967Z"
                fill="#6B7280"
              />
            </svg>
          </div>

          {open && (
            <div className="absolute right-0 top-full mt-2 z-50">
              <div className="relative w-44">
                <div className="topbar-user-arrow" />
                {/* กล่องเมนู */}
                <div className="relative z-10 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
                  <div className="topbar-user-summary">
                    <div className="topbar-user-name">{displayName}</div>
                    <div className="topbar-user-email">{displayEmail}</div>
                    <div className="topbar-user-role">({displayRole})</div>
                  </div>

                  <div className="topbar-user-divider" />
                  <button
                    type="button"
                    onClick={changeLanguage}
                    className="flex justify-between w-full cursor-pointer px-4 py-2 text-left text-[20px] text-[#33475B] transition-colors hover:bg-[#e7f1fc]"
                  >
                    <span>
                      Language 
                    </span>
                    <span>
                      <span className={`${language==="EN"
                      ?(
                        "font-semibold text-[#33475B]"
                      ):(
                        "font-normal text-[#6B7280]"
                      )}`}>
                        EN
                      </span>
                      <span> | </span>
                      <span className={`${language==="TH"
                      ?(
                        "font-semibold text-[#33475B]"
                      ):(
                        "font-normal text-[#6B7280]"
                      )}`}>
                        TH
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleProfile}
                    className="block w-full cursor-pointer px-4 py-2 text-left text-[20px] text-[#33475B] transition-colors hover:bg-[#e7f1fc]"
                  >
                    Edit Profile
                  </button>

                  <button
                    type="button"
                    onClick={handleSelectPlatforms}
                    className="block w-full cursor-pointer px-4 py-2 text-left text-[20px] text-[#33475B] transition-colors hover:bg-[#e7f1fc]"
                  >
                    Change My Platform
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="block w-full cursor-pointer px-4 py-2 text-left text-[20px] text-[#33475B] transition-colors hover:bg-[#e7f1fc]"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
