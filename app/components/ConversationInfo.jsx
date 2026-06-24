// app/components/ConversationInfo.jsx
"use client";

import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";

function formatDateTime(dateValue) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function getChannelIcon(channelType) {
  const t = String(channelType || "").toLowerCase();

  if (t === "line") return "/image/line_icon.png";
  if (t === "facebook" || t === "messenger") {
    return "/image/messenger_icon.png";
  }

  return "/image/line_icon.png";
}

const EMPTY_CONTACT = {
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
};

const toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 1800,
  timerProgressBar: true,
});

function InfoRow({
  label,
  fieldKey,
  value,
  onChange,
  onBlur,
  onKeyDown,
  onClickEdit,
  inputRef,
  saving,
}) {
  return (
    <div className="conversation-info-row">
      <div className="conversation-info-label">{label}</div>

      <div className="conversation-info-field">
        <input
          ref={inputRef}
          className="conversation-info-input"
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          onBlur={() => onBlur(fieldKey)}
          onKeyDown={(e) => onKeyDown(e, fieldKey)}
          // placeholder=""
          disabled={saving}
        />

        <button
          type="button"
          className="conversation-info-edit"
          aria-label={`Edit ${label}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClickEdit}
          disabled={saving}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M3.25 22C3.25 21.5858 3.58579 21.25 4 21.25H20C20.4142 21.25 20.75 21.5858 20.75 22C20.75 22.4142 20.4142 22.75 20 22.75H4C3.58579 22.75 3.25 22.4142 3.25 22Z"
              fill="#33475B"
            />
            <path
              d="M11.5201 14.929L11.5201 14.9289L17.4368 9.01225C16.6315 8.6771 15.6777 8.12656 14.7757 7.22455C13.8736 6.32238 13.323 5.36846 12.9879 4.56312L7.07106 10.4799L7.07101 10.48C6.60932 10.9417 6.37846 11.1725 6.17992 11.4271C5.94571 11.7273 5.74491 12.0522 5.58107 12.396C5.44219 12.6874 5.33894 12.9972 5.13245 13.6167L4.04356 16.8833C3.94194 17.1882 4.02128 17.5243 4.2485 17.7515C4.47573 17.9787 4.81182 18.0581 5.11667 17.9564L8.38334 16.8676C9.00281 16.6611 9.31256 16.5578 9.60398 16.4189C9.94775 16.2551 10.2727 16.0543 10.5729 15.8201C10.8275 15.6215 11.0584 15.3907 11.5201 14.929Z"
              fill="#33475B"
            />
            <path
              d="M19.0786 7.37044C20.3071 6.14188 20.3071 4.14999 19.0786 2.92142C17.85 1.69286 15.8581 1.69286 14.6296 2.92142L13.9199 3.63105C13.9296 3.6604 13.9397 3.69015 13.9502 3.72028C14.2103 4.47 14.701 5.45281 15.6243 6.37602C16.5475 7.29923 17.5303 7.78999 18.28 8.05009C18.31 8.0605 18.3396 8.07054 18.3688 8.08021L19.0786 7.37044Z"
              fill="#33475B"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function ConversationInfo({ conversation, onUnauthorized }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [openContact, setOpenContact] = useState(true);
  const [openTag, setOpenTag] = useState(true);
  const [openLabel, setOpenLabel] = useState(true);
  const [openNote, setOpenNote] = useState(true);
  const [savingField, setSavingField] = useState("");
  const [contactForm, setContactForm] = useState(EMPTY_CONTACT);
  const [savedContact, setSavedContact] = useState(EMPTY_CONTACT);
  const inputRefs = useRef({});

  const conversationId = conversation?._id || "";

  useEffect(() => {
    if (!conversationId) {
      setData(null);
      setError("");
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        setLoading(true);
        setError("");

        const res = await fetch(`/api/conversations/${conversationId}/info`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });

        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (!res.ok) {
          setData(null);
          setError(json?.error || "โหลดข้อมูลไม่สำเร็จ");
          return;
        }
        const nextContact = {
          firstName: json?.customer?.contactDescription?.firstName || "",
          lastName: json?.customer?.contactDescription?.lastName || "",
          email: json?.customer?.contactDescription?.email || "",
          phoneNumber: json?.customer?.contactDescription?.phoneNumber || "",
        };
        setData(json);
        setContactForm(nextContact);
        setSavedContact(nextContact);
      } catch (err) {
        if (err?.name === "AbortError") return;
        console.error(err);
        setData(null);
        setError("โหลดข้อมูลไม่สำเร็จ");
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [conversationId]);

  const customer = data?.customer;
  const tags = data?.tags || [];
  const labels = data?.labels || [];
  const notes = data?.notes || [];

  const avatar =
    customer?.cachedPictureUrl ||
    customer?.pictureUrl ||
    data?.conversation?.customerAvatar ||
    "";

  const displayName =
    customer?.displayName ||
    data?.conversation?.customerName ||
    "-";

  const channelType =
    data?.conversation?.channelType ||
    conversation?.channelType ||
    "line";

  const channelIcon = getChannelIcon(channelType);
  const handleContactChange = (fieldKey, value) => {
    setContactForm((prev) => ({
      ...prev,
      [fieldKey]: value,
    }));
  };

  const handleContactKeyDown = (e, fieldKey) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.blur();
    }

    if (e.key === "Escape") {
      setContactForm((prev) => ({
        ...prev,
        [fieldKey]: savedContact?.[fieldKey] || "",
      }));
      e.currentTarget.blur();
    }
  };

  const handleSaveContactField = async (fieldKey) => {
    if (!conversationId) return;
    if (savingField === fieldKey) return;

    const currentValue = String(contactForm?.[fieldKey] ?? "").trim();
    const oldValue = String(savedContact?.[fieldKey] ?? "").trim();

    if (currentValue === oldValue) return;

    try {
      setSavingField(fieldKey);

      const res = await fetch(
        `/api/conversations/${conversationId}/contact-description`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            field: fieldKey,
            value: currentValue,
          }),
        }
      );

      const json = await res.json().catch(() => ({}));

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      if (!res.ok) {
        await toast.fire({
          icon: "error",
          title: json?.error || "บันทึกข้อมูลไม่สำเร็จ",
        });
        return;
      }

      setSavedContact((prev) => ({
        ...prev,
        [fieldKey]: json?.value ?? currentValue,
      }));

      setData((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          customer: {
            ...(prev.customer || {}),
            contactDescription: {
              ...(prev.customer?.contactDescription || {}),
              ...(json?.contactDescription || {}),
            },
          },
        };
      });

      await toast.fire({
        icon: "success",
        title: "บันทึกข้อมูลแล้ว",
      });
    } catch (err) {
      console.error(err);
      await toast.fire({
        icon: "error",
        title: "บันทึกข้อมูลไม่สำเร็จ",
      });
    } finally {
      setSavingField("");
    }
  };
  
  return (
    <div className="conversation-info-wrap">
      <div className="conversation-info-tabs">
        <button className="active">Information</button>
        <button>AI assistant</button>
        <button>Automation Log</button>
      </div>

      {loading ? (
        <div className="conversation-info-loading">กำลังโหลด...</div>
      ) : error ? (
        <div className="conversation-info-error">{error}</div>
      ) : (
        <div className="conversation-info-body">
          <div className="conversation-info-profile">
            <div className="conversation-info-profile-top">
              <div className="conversation-info-avatar-wrap">
                <div className="conversation-info-avatar">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={displayName}
                      onError={(e) => {
                        e.currentTarget.src = "/image/no_image.jpg";
                      }}
                    />
                  ) : (
                    <img src="/image/no_image.jpg" alt={displayName} />
                  )}
                </div>

                <div className="conversation-info-channel-badge">
                  <img src={channelIcon} alt={channelType} />
                </div>
              </div>

              <div className="conversation-info-profile-meta">
                <div className="conversation-info-display-name">
                  {displayName}
                </div>
                
              </div>
            </div>
            <div className="conversation-info-social-id-label">
              {`Social ID: `}<span className="conversation-info-social-id">
                {customer?.externalUserId ||
                data?.conversation?.externalUserId ||
                "-"}
              </span>
            </div>
          </div>

          <div className="conversation-info-section">
            <button className="conversation-info-section-title"
              onClick={() => setOpenContact((v) => !v)}
            >
              <div className={`transition-transform duration-200 ${
                openContact ? "" : "-rotate-90"
              }`}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path fillRule="evenodd" clipRule="evenodd" d="M16.5303 8.96967C16.8232 9.26256 16.8232 9.73744 16.5303 10.0303L12.5303 14.0303C12.2374 14.3232 11.7626 14.3232 11.4697 14.0303L7.46967 10.0303C7.17678 9.73744 7.17678 9.26256 7.46967 8.96967C7.76256 8.67678 8.23744 8.67678 8.53033 8.96967L12 12.4393L15.4697 8.96967C15.7626 8.67678 16.2374 8.67678 16.5303 8.96967Z" fill="#6B7280"/>
                </svg>
              </div>
              Contact Description
            </button>
            {openContact ? (
              <div>
                <InfoRow
                  label="Name"
                  fieldKey="firstName"
                  value={contactForm.firstName}
                  onChange={handleContactChange}
                  onBlur={handleSaveContactField}
                  onKeyDown={handleContactKeyDown}
                  onClickEdit={() => inputRefs.current.firstName?.focus()}
                  inputRef={(el) => {
                    inputRefs.current.firstName = el;
                  }}
                  saving={savingField === "firstName"}
                />

                <InfoRow
                  label="Last Name"
                  fieldKey="lastName"
                  value={contactForm.lastName}
                  onChange={handleContactChange}
                  onBlur={handleSaveContactField}
                  onKeyDown={handleContactKeyDown}
                  onClickEdit={() => inputRefs.current.lastName?.focus()}
                  inputRef={(el) => {
                    inputRefs.current.lastName = el;
                  }}
                  saving={savingField === "lastName"}
                />

                <InfoRow
                  label="E-mail"
                  fieldKey="email"
                  value={contactForm.email}
                  onChange={handleContactChange}
                  onBlur={handleSaveContactField}
                  onKeyDown={handleContactKeyDown}
                  onClickEdit={() => inputRefs.current.email?.focus()}
                  inputRef={(el) => {
                    inputRefs.current.email = el;
                  }}
                  saving={savingField === "email"}
                />

                <InfoRow
                  label="Phone Number"
                  fieldKey="phoneNumber"
                  value={contactForm.phoneNumber}
                  onChange={handleContactChange}
                  onBlur={handleSaveContactField}
                  onKeyDown={handleContactKeyDown}
                  onClickEdit={() => inputRefs.current.phoneNumber?.focus()}
                  inputRef={(el) => {
                    inputRefs.current.phoneNumber = el;
                  }}
                  saving={savingField === "phoneNumber"}
                />
              </div>
            ) : (
              <></>
            )}
          </div>

          <div className="conversation-info-section">
            <div className="conversation-info-section-head">
              <button className="conversation-info-section-title"
                onClick={() => setOpenTag((v) => !v)}
              >
                <div className={`transition-transform duration-200 ${
                openTag ? "" : "-rotate-90"
              }`}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="evenodd" clipRule="evenodd" d="M16.5303 8.96967C16.8232 9.26256 16.8232 9.73744 16.5303 10.0303L12.5303 14.0303C12.2374 14.3232 11.7626 14.3232 11.4697 14.0303L7.46967 10.0303C7.17678 9.73744 7.17678 9.26256 7.46967 8.96967C7.76256 8.67678 8.23744 8.67678 8.53033 8.96967L12 12.4393L15.4697 8.96967C15.7626 8.67678 16.2374 8.67678 16.5303 8.96967Z" fill="#6B7280"/>
                  </svg>
                </div>
                Tags 
                {tags.length!==0
                  ?(
                      <span className="text-[#9CA3AF] pl-1.5">({tags.length})</span>
                    )
                  :(
                    <span/>
                  )
                }
              </button>
              <button className="conversation-info-action-btn">
                + Add Tag
              </button>
            </div>

            {openTag ? (
              <div className="conversation-chip-list">
                {tags.map((tag) => (
                  <div
                    key={tag._id}
                    className="conversation-chip"
                    style={{ backgroundColor: tag.color || "#E5E7EB" }}
                  >
                    {tag.name}
                  </div>
                ))}
              </div>
            ) : (
              <div />
            )}
          </div>

          <div className="conversation-info-section">
            <div className="conversation-info-section-head">
              <button className="conversation-info-section-title"
                onClick={() => setOpenLabel((v) => !v)}
              >
                <div className={`transition-transform duration-200 ${
                  openLabel ? "" : "-rotate-90"}`}
                  >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="evenodd" clipRule="evenodd" d="M16.5303 8.96967C16.8232 9.26256 16.8232 9.73744 16.5303 10.0303L12.5303 14.0303C12.2374 14.3232 11.7626 14.3232 11.4697 14.0303L7.46967 10.0303C7.17678 9.73744 7.17678 9.26256 7.46967 8.96967C7.76256 8.67678 8.23744 8.67678 8.53033 8.96967L12 12.4393L15.4697 8.96967C15.7626 8.67678 16.2374 8.67678 16.5303 8.96967Z" fill="#6B7280"/>
                  </svg>
                </div>
                Label 
                {labels.length!==0
                  ?(
                      <span className="text-[#9CA3AF] pl-1.5">({labels.length})</span>
                    )
                  :(
                    <span/>
                  )
                }
              </button>
              <button className="conversation-info-action-btn">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <g clipPath="url(#clip0_26300_15032)">
                  <path d="M12.7531 24H11.2469C10.0286 24 9.03745 23.0089 9.03745 21.7906V21.2811C8.51953 21.1156 8.01633 20.9067 7.53291 20.6565L7.17178 21.0177C6.29714 21.8934 4.89609 21.8677 4.04686 21.0173L2.98228 19.9528C2.13155 19.103 2.10708 17.7024 2.98256 16.8279L3.34341 16.467C3.09323 15.9836 2.88441 15.4805 2.71889 14.9625H2.20936C0.991172 14.9625 0 13.9714 0 12.7531V11.2469C0 10.0286 0.991172 9.0375 2.20941 9.0375H2.71894C2.88445 8.51953 3.09328 8.01638 3.34345 7.53295L2.98233 7.17188C2.10736 6.29784 2.1315 4.89712 2.98261 4.04695L4.04728 2.98233C4.89848 2.12995 6.2992 2.10867 7.17216 2.98261L7.53295 3.34341C8.01638 3.09328 8.51958 2.88441 9.0375 2.71889V2.20936C9.0375 0.991125 10.0286 0 11.2469 0H12.7531C13.9714 0 14.9625 0.991125 14.9625 2.20936V2.71894C15.4804 2.88441 15.9836 3.09328 16.467 3.34345L16.8282 2.98233C17.7028 2.10661 19.1039 2.1323 19.9531 2.98266L21.0177 4.04719C21.8684 4.89698 21.8929 6.29756 21.0174 7.17211L20.6565 7.53295C20.9067 8.01638 21.1155 8.51948 21.2811 9.0375H21.7906C23.0088 9.0375 24 10.0286 24 11.2469V12.7531C24 13.9714 23.0088 14.9625 21.7906 14.9625H21.2811C21.1155 15.4805 20.9067 15.9836 20.6565 16.467L21.0177 16.8282C21.8926 17.7022 21.8685 19.1029 21.0174 19.9531L19.9527 21.0177C19.1015 21.8701 17.7008 21.8914 16.8278 21.0174L16.467 20.6566C15.9836 20.9068 15.4804 21.1156 14.9625 21.2812V21.7907C14.9625 23.0089 13.9714 24 12.7531 24ZM7.76798 19.1798C8.43956 19.577 9.16238 19.8771 9.91631 20.0716C10.2268 20.1518 10.4438 20.4318 10.4438 20.7525V21.7906C10.4438 22.2335 10.8041 22.5938 11.2469 22.5938H12.7531C13.196 22.5938 13.5563 22.2335 13.5563 21.7906V20.7525C13.5563 20.4318 13.7732 20.1518 14.0837 20.0716C14.8377 19.8771 15.5605 19.577 16.2321 19.1798C16.5084 19.0164 16.8602 19.0609 17.0872 19.2879L17.8226 20.0233C18.1396 20.3407 18.6488 20.3334 18.9581 20.0236L20.0234 18.9584C20.3319 18.6502 20.3422 18.141 20.0237 17.8228L19.288 17.0871C19.061 16.8601 19.0166 16.5083 19.1799 16.232C19.5771 15.5605 19.8771 14.8377 20.0717 14.0837C20.1518 13.7732 20.4319 13.5563 20.7525 13.5563H21.7906C22.2335 13.5563 22.5938 13.196 22.5938 12.7532V11.2469C22.5938 10.8041 22.2335 10.4438 21.7906 10.4438H20.7525C20.4318 10.4438 20.1518 10.2269 20.0717 9.91641C19.8771 9.16242 19.5771 8.43961 19.1799 7.76808C19.0166 7.4918 19.061 7.13995 19.288 6.91298L20.0234 6.17756C20.3413 5.86003 20.333 5.35097 20.0237 5.04202L18.9585 3.97678C18.6497 3.66759 18.1404 3.65855 17.8229 3.9765L17.0872 4.7122C16.8603 4.93922 16.5083 4.98366 16.2321 4.82025C15.5605 4.42308 14.8377 4.12303 14.0838 3.92845C13.7733 3.84834 13.5563 3.56831 13.5563 3.24764V2.20936C13.5563 1.76653 13.196 1.40625 12.7532 1.40625H11.247C10.8041 1.40625 10.4438 1.76653 10.4438 2.20936V3.24755C10.4438 3.56822 10.2269 3.84825 9.91636 3.92836C9.16242 4.12294 8.43961 4.42298 7.76803 4.82016C7.49166 4.98352 7.13986 4.93908 6.91289 4.71211L6.17752 3.97669C5.86045 3.65925 5.35125 3.66661 5.04202 3.97636L3.97669 5.04164C3.66816 5.3498 3.65784 5.859 3.97641 6.17719L4.71211 6.91289C4.93908 7.13986 4.98352 7.4917 4.82016 7.76798C4.42298 8.43952 4.12298 9.16233 3.92841 9.91631C3.84825 10.2268 3.56822 10.4437 3.24759 10.4437H2.20941C1.76658 10.4437 1.40625 10.804 1.40625 11.2469V12.7531C1.40625 13.196 1.76658 13.5563 2.20941 13.5563H3.24755C3.56822 13.5563 3.8482 13.7732 3.92836 14.0836C4.12294 14.8376 4.42298 15.5604 4.82011 16.232C4.98347 16.5083 4.93903 16.8601 4.71206 17.0871L3.97664 17.8225C3.65873 18.14 3.66703 18.6491 3.97636 18.958L5.04159 20.0233C5.35036 20.3325 5.85961 20.3415 6.17714 20.0235L6.9128 19.2878C7.08005 19.1206 7.428 18.9788 7.76798 19.1798Z" fill="#2555C0"/>
                  <path d="M12.0002 17.2211C9.1208 17.2211 6.77832 14.8786 6.77832 11.9992C6.77832 9.11987 9.1208 6.77734 12.0002 6.77734C14.8796 6.77734 17.2221 9.11987 17.2221 11.9992C17.2221 14.8786 14.8796 17.2211 12.0002 17.2211ZM12.0002 8.18359C9.89621 8.18359 8.18457 9.89528 8.18457 11.9992C8.18457 14.1032 9.89626 15.8148 12.0002 15.8148C14.1041 15.8148 15.8158 14.1032 15.8158 11.9992C15.8158 9.89528 14.1042 8.18359 12.0002 8.18359Z" fill="#2555C0"/>
                  </g>
                  <defs>
                  <clipPath id="clip0_26300_15032">
                  <rect width="24" height="24" fill="white"/>
                  </clipPath>
                  </defs>
                </svg>

                Setting
              </button>
            </div>

            {openLabel ? (
              <div className="conversation-chip-list">
                {labels.map((label) => (
                  <div
                    key={label._id}
                    className="conversation-chip outline"
                  >
                    {label.name}
                  </div>
                ))}
              </div>
            ) : (
              <div></div>
            )}
          </div>

          <div className="conversation-info-section">
            <div className="conversation-info-section-head">
              <button className="conversation-info-section-title"
                onClick={() => setOpenNote((v) => !v)}
              >
                <div className={`transition-transform duration-200 ${
                  openNote ? "" : "-rotate-90"}`}
                >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path fillRule="evenodd" clipRule="evenodd" d="M16.5303 8.96967C16.8232 9.26256 16.8232 9.73744 16.5303 10.0303L12.5303 14.0303C12.2374 14.3232 11.7626 14.3232 11.4697 14.0303L7.46967 10.0303C7.17678 9.73744 7.17678 9.26256 7.46967 8.96967C7.76256 8.67678 8.23744 8.67678 8.53033 8.96967L12 12.4393L15.4697 8.96967C15.7626 8.67678 16.2374 8.67678 16.5303 8.96967Z" fill="#6B7280"/>
                </svg>
              </div>
                Note 
                {notes.length!==0
                  ?(
                      <span className="text-[#9CA3AF] pl-1.5">({notes.length})</span>
                    )
                  :(
                    <span/>
                  )
                }
              </button>
              <button className="conversation-info-action-btn">
                + Add Note
              </button>
            </div>

            {openNote ? (
              <div className="conversation-note-input">
                SK000000006435
                <div className="line-bottom">
                  <div className="left-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12.75 11C12.75 10.5858 12.4142 10.25 12 10.25C11.5858 10.25 11.25 10.5858 11.25 11V17C11.25 17.4142 11.5858 17.75 12 17.75C12.4142 17.75 12.75 17.4142 12.75 17V11Z" fill="black"/>
                      <path fillRule="evenodd" clipRule="evenodd" d="M12 1.25C6.06294 1.25 1.25 6.06294 1.25 12C1.25 17.9371 6.06294 22.75 12 22.75C17.9371 22.75 22.75 17.9371 22.75 12C22.75 6.06294 17.9371 1.25 12 1.25ZM2.75 12C2.75 6.89137 6.89137 2.75 12 2.75C17.1086 2.75 21.25 6.89137 21.25 12C21.25 17.1086 17.1086 21.25 12 21.25C6.89137 21.25 2.75 17.1086 2.75 12Z" fill="black"/>
                      <path d="M13 8C13 8.55228 12.5523 9 12 9C11.4477 9 11 8.55228 11 8C11 7.44772 11.4477 7 12 7C12.5523 7 13 7.44772 13 8Z" fill="black"/>
                    </svg>
                    {/* ({formatDateTime()}) */}
                  </div>
                  <div className="right-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M4.76 18.8096C4.76 18.8096 4.84 18.8096 4.87 18.8096L7.8 18.5396C8.21 18.4996 8.59 18.3196 8.88 18.0296L19.94 6.96961C20.46 6.44961 20.75 5.75961 20.75 5.02961C20.75 4.29961 20.46 3.60961 19.94 3.08961L19.23 2.37961C18.19 1.33961 16.38 1.33961 15.34 2.37961L13.93 3.78961L4.29 13.4296C4 13.7196 3.82 14.0996 3.79 14.5096L3.52 17.4396C3.49 17.8096 3.62 18.1696 3.88 18.4396C4.12 18.6796 4.43 18.8096 4.76 18.8096ZM17.29 3.06961C17.61 3.06961 17.93 3.18961 18.17 3.43961L18.88 4.14961C19.12 4.38961 19.25 4.69961 19.25 5.02961C19.25 5.35961 19.12 5.67961 18.88 5.90961L18 6.78961L15.53 4.31961L16.41 3.43961C16.65 3.19961 16.97 3.06961 17.29 3.06961ZM5.28 14.6496C5.28 14.5896 5.31 14.5396 5.35 14.4996L14.46 5.37961L16.93 7.84961L7.82 16.9596C7.82 16.9596 7.72 17.0296 7.67 17.0296L5.04 17.2696L5.28 14.6396V14.6496ZM22.75 21.9996C22.75 22.4096 22.41 22.7496 22 22.7496H2C1.59 22.7496 1.25 22.4096 1.25 21.9996C1.25 21.5896 1.59 21.2496 2 21.2496H22C22.41 21.2496 22.75 21.5896 22.75 21.9996Z" fill="#6B7280"/>
                    </svg>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M15.8401 22.25H8.16009C7.39171 22.2389 6.65584 21.9381 6.09963 21.4079C5.54343 20.8776 5.20788 20.157 5.16009 19.39L4.25009 5.55C4.24542 5.44966 4.2607 5.34938 4.29502 5.25498C4.32935 5.16057 4.38206 5.07391 4.45009 5C4.52017 4.9234 4.60503 4.86177 4.69954 4.81881C4.79406 4.77584 4.89629 4.75244 5.00009 4.75H19.0001C19.1029 4.74977 19.2047 4.7707 19.2991 4.81148C19.3936 4.85226 19.4786 4.91202 19.5489 4.98704C19.6193 5.06207 19.6734 5.15077 19.708 5.24761C19.7426 5.34446 19.7569 5.44739 19.7501 5.55L18.8801 19.39C18.8318 20.1638 18.4906 20.8902 17.9259 21.4214C17.3612 21.9527 16.6154 22.249 15.8401 22.25ZM5.84009 6.25L6.61009 19.3C6.63553 19.6935 6.81 20.0625 7.09797 20.3319C7.38594 20.6013 7.76576 20.7508 8.16009 20.75H15.8401C16.2337 20.7485 16.6122 20.5982 16.8997 20.3292C17.1872 20.0603 17.3623 19.6927 17.3901 19.3L18.2001 6.3L5.84009 6.25Z" fill="#6B7280"/>
                      <path d="M21 6.25H3C2.80109 6.25 2.61032 6.17098 2.46967 6.03033C2.32902 5.88968 2.25 5.69891 2.25 5.5C2.25 5.30109 2.32902 5.11032 2.46967 4.96967C2.61032 4.82902 2.80109 4.75 3 4.75H21C21.1989 4.75 21.3897 4.82902 21.5303 4.96967C21.671 5.11032 21.75 5.30109 21.75 5.5C21.75 5.69891 21.671 5.88968 21.5303 6.03033C21.3897 6.17098 21.1989 6.25 21 6.25Z" fill="#6B7280"/>
                      <path d="M15 6.25H9C8.80189 6.24741 8.61263 6.16756 8.47253 6.02747C8.33244 5.88737 8.25259 5.69811 8.25 5.5V3.7C8.26268 3.18682 8.47219 2.69816 8.83518 2.33518C9.19816 1.97219 9.68682 1.76268 10.2 1.75H13.8C14.3217 1.76305 14.8177 1.97951 15.182 2.35317C15.5463 2.72684 15.7502 3.22812 15.75 3.75V5.5C15.7474 5.69811 15.6676 5.88737 15.5275 6.02747C15.3874 6.16756 15.1981 6.24741 15 6.25ZM9.75 4.75H14.25V3.75C14.25 3.63065 14.2026 3.51619 14.1182 3.4318C14.0338 3.34741 13.9193 3.3 13.8 3.3H10.2C10.0807 3.3 9.96619 3.34741 9.8818 3.4318C9.79741 3.51619 9.75 3.63065 9.75 3.75V4.75Z" fill="#6B7280"/>
                      <path d="M15 18.25C14.8019 18.2474 14.6126 18.1676 14.4725 18.0275C14.3324 17.8874 14.2526 17.6981 14.25 17.5V9.5C14.25 9.30109 14.329 9.11032 14.4697 8.96967C14.6103 8.82902 14.8011 8.75 15 8.75C15.1989 8.75 15.3897 8.82902 15.5303 8.96967C15.671 9.11032 15.75 9.30109 15.75 9.5V17.5C15.7474 17.6981 15.6676 17.8874 15.5275 18.0275C15.3874 18.1676 15.1981 18.2474 15 18.25Z" fill="#6B7280"/>
                      <path d="M9 18.25C8.80189 18.2474 8.61263 18.1676 8.47253 18.0275C8.33244 17.8874 8.25259 17.6981 8.25 17.5V9.5C8.25 9.30109 8.32902 9.11032 8.46967 8.96967C8.61032 8.82902 8.80109 8.75 9 8.75C9.19891 8.75 9.38968 8.82902 9.53033 8.96967C9.67098 9.11032 9.75 9.30109 9.75 9.5V17.5C9.74741 17.6981 9.66756 17.8874 9.52747 18.0275C9.38737 18.1676 9.19811 18.2474 9 18.25Z" fill="#6B7280"/>
                      <path d="M12 18.25C11.8019 18.2474 11.6126 18.1676 11.4725 18.0275C11.3324 17.8874 11.2526 17.6981 11.25 17.5V9.5C11.25 9.30109 11.329 9.11032 11.4697 8.96967C11.6103 8.82902 11.8011 8.75 12 8.75C12.1989 8.75 12.3897 8.82902 12.5303 8.96967C12.671 9.11032 12.75 9.30109 12.75 9.5V17.5C12.7474 17.6981 12.6676 17.8874 12.5275 18.0275C12.3874 18.1676 12.1981 18.2474 12 18.25Z" fill="#6B7280"/>
                    </svg>
                  </div>
                </div>
              </div>
            ) : (
              <></>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
