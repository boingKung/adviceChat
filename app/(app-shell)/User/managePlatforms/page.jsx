"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import PageLoading from "@/app/components/PageLoading";
import Swal from "sweetalert2";
import "./manage_platform.css";

const emptyLine = {
  enabled: false,
  channelId: "",
  name: "LINE",
  channel_secret: "",
  channel_access_token: "",
};

const emptyFacebook = {
  enabled: false,
  channelId: "",
  name: "Facebook",
  page_id: "",
  page_access_token: "",
  app_secret: "",
  verify_token: "",
};

const initialDraft = {
  _id: "",
  name: "",
  line: { ...emptyLine },
  facebook: { ...emptyFacebook },
};

const INITIAL_FILTERS = {
  platformId: "all",
  channelType: "all",
  keyword: "",
};

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M8 3.33331V12.6666M3.33334 7.99998H12.6667"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
      <path
        d="M17.5 17.5L13.875 13.875M15.8333 9.16667C15.8333 12.8486 12.8486 15.8333 9.16667 15.8333C5.48477 15.8333 2.5 12.8486 2.5 9.16667C2.5 5.48477 5.48477 2.5 9.16667 2.5C12.8486 2.5 15.8333 5.48477 15.8333 9.16667Z"
        stroke="#98A2B3"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <path
        d="M15 5L5 15M5 5L15 15"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <rect
        x="9"
        y="9"
        width="11"
        height="11"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M6 15H5C3.89543 15 3 14.1046 3 13V5C3 3.89543 3.89543 3 5 3H13C14.1046 3 15 3.89543 15 5V6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <g clipPath="url(#clip0_edit_platform)">
        <path
          d="M15.3242 3.63548C15.3056 3.51748 15.1162 2.45748 14.3482 1.68348C13.5769 0.928815 12.5129 0.742149 12.3942 0.723482C12.2362 0.697482 12.0749 0.730815 11.9396 0.814815C11.8922 0.844149 11.1969 1.27948 9.82422 2.44015C10.5302 2.68948 11.4429 3.12215 12.1829 3.84615C12.9256 4.57282 13.3696 5.46682 13.6242 6.16015C14.7709 4.82015 15.2022 4.14148 15.2309 4.09482C15.3162 3.95815 15.3496 3.79482 15.3242 3.63548Z"
          fill="#374151"
        />
        <path
          d="M8.63522 3.48242C7.91989 4.12776 7.08722 4.91176 6.13389 5.85842C2.09188 9.87176 1.03189 11.4764 0.988552 11.5424C0.927885 11.6358 0.891219 11.7431 0.882552 11.8538L0.669885 14.5678C0.655219 14.7624 0.725219 14.9531 0.863219 15.0911C0.988552 15.2164 1.15855 15.2864 1.33522 15.2864C1.35189 15.2864 1.36922 15.2864 1.38655 15.2844L4.12055 15.0738C4.23055 15.0651 4.33655 15.0298 4.42922 14.9704C4.49589 14.9278 6.11122 13.8751 10.1526 9.86242C11.1272 8.89442 11.9312 8.05176 12.5892 7.33109C12.4886 6.89842 12.1372 5.66376 11.2526 4.79909C10.3552 3.92109 9.06455 3.57709 8.63522 3.48242Z"
          fill="#374151"
        />
      </g>
      <defs>
        <clipPath id="clip0_edit_platform">
          <rect width="16" height="16" fill="white" />
        </clipPath>
      </defs>
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M13.9987 2.66666H11.932C11.6131 1.11572 10.2488 0.002 8.66534 0H7.332C5.74859 0.002 4.38428 1.11572 4.06534 2.66666H1.99869C1.6305 2.66666 1.33203 2.96513 1.33203 3.33331C1.33203 3.7015 1.6305 4 1.99869 4H2.66534V12.6667C2.66756 14.5067 4.15866 15.9978 5.99869 16H9.99869C11.8387 15.9978 13.3298 14.5067 13.332 12.6667V4H13.9987C14.3669 4 14.6653 3.70153 14.6653 3.33334C14.6653 2.96516 14.3669 2.66666 13.9987 2.66666ZM7.33203 11.3333C7.33203 11.7015 7.03356 12 6.66537 12C6.29716 12 5.99869 11.7015 5.99869 11.3333V7.33334C5.99869 6.96516 6.29716 6.66669 6.66534 6.66669C7.03353 6.66669 7.332 6.96516 7.332 7.33334V11.3333H7.33203ZM9.99869 11.3333C9.99869 11.7015 9.70022 12 9.33203 12C8.96384 12 8.66538 11.7015 8.66538 11.3333V7.33334C8.66538 6.96516 8.96384 6.66669 9.33203 6.66669C9.70022 6.66669 9.99869 6.96516 9.99869 7.33334V11.3333ZM5.44603 2.66666C5.72959 1.86819 6.48472 1.33434 7.33203 1.33331H8.66538C9.51269 1.33434 10.2678 1.86819 10.5514 2.66666H5.44603Z"
        fill="#FF3B30"
      />
    </svg>
  );
}

function LineMiniIcon() {
  return (
    <img
      src="/image/line_icon.png"
      alt="LINE"
      className="manage-platform-channel-icon"
      draggable={false}
    />
  );
}

function FacebookMiniIcon() {
  return (
    <img
      src="/image/messenger_icon.png"
      alt="Facebook"
      className="manage-platform-channel-icon"
      draggable={false}
    />
  );
}

function mapPlatformToDraft(platform) {
  const channels = Array.isArray(platform?.channels) ? platform.channels : [];
  const line = channels.find((x) => String(x.type || "").toLowerCase() === "line");
  const facebook = channels.find(
    (x) => String(x.type || "").toLowerCase() === "facebook"
  );

  return {
    _id: platform?._id || "",
    name: platform?.name || "",
    line: {
      ...emptyLine,
      enabled: !!line && line.isActive !== false,
      channelId: line?._id || "",
      name: line?.name || "LINE",
      channel_secret: line?.credentials?.channel_secret || "",
      channel_access_token: line?.credentials?.channel_access_token || "",
    },
    facebook: {
      ...emptyFacebook,
      enabled: !!facebook && facebook.isActive !== false,
      channelId: facebook?._id || "",
      name: facebook?.name || "Facebook",
      page_id: facebook?.credentials?.page_id || "",
      page_access_token: facebook?.credentials?.page_access_token || "",
      app_secret: facebook?.credentials?.app_secret || "",
      verify_token: facebook?.credentials?.verify_token || "",
    },
  };
}

function findChannelByType(platform, type) {
  const channels = Array.isArray(platform?.channels) ? platform.channels : [];
  return channels.find(
    (item) =>
      String(item?.type || "").toLowerCase() === type &&
      item?.isActive !== false
  );
}

export default function ManagePlatformsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [platforms, setPlatforms] = useState([]);
  const [baseUrl, setBaseUrl] = useState("");

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);

  const [platformModalOpen, setPlatformModalOpen] = useState(false);
  const [draft, setDraft] = useState(initialDraft);

  const [portalReady, setPortalReady] = useState(false);
  const [actionMenu, setActionMenu] = useState({
    platformId: "",
    top: 0,
    left: 0,
  });

  useEffect(() => {
    setPortalReady(true);

    if (typeof window !== "undefined") {
      setBaseUrl(process.env.NEXT_PUBLIC_APP_URL);
    }

    (async () => {
      try {
        await loadPlatforms();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function loadPlatforms() {
    try {
      const res = await fetch("/api/admin/platforms", {
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      if (!res.ok || !data?.ok) {
        console.error("GET /api/admin/platforms failed:", data);
        await Swal.fire({
          icon: "error",
          title: "โหลดข้อมูลไม่สำเร็จ",
          text: data?.message || "โหลดข้อมูล Platform ไม่สำเร็จ",
          confirmButtonColor: "#2555c0",
        });
        return;
      }

      setPlatforms(Array.isArray(data.platforms) ? data.platforms : []);
    } catch (err) {
      console.error("loadPlatforms error:", err);
      await Swal.fire({
        icon: "error",
        title: "โหลดข้อมูลไม่สำเร็จ",
        text: "โหลดข้อมูล Platform ไม่สำเร็จ",
        confirmButtonColor: "#2555c0",
      });
    }
  }

  function openCreatePlatform() {
    setDraft({
      _id: "",
      name: "",
      line: { ...emptyLine },
      facebook: { ...emptyFacebook },
    });
    setPlatformModalOpen(true);
  }

  function openEditPlatform(platform) {
    setDraft(mapPlatformToDraft(platform));
    setPlatformModalOpen(true);
  }

  function closePlatformModal() {
    if (saving) return;
    setPlatformModalOpen(false);
    setDraft({
      _id: "",
      name: "",
      line: { ...emptyLine },
      facebook: { ...emptyFacebook },
    });
  }

  function setPlatformName(value) {
    setDraft((prev) => ({ ...prev, name: value }));
  }

  function updateLine(name, value) {
    setDraft((prev) => ({
      ...prev,
      line: {
        ...prev.line,
        [name]: value,
      },
    }));
  }

  function updateFacebook(name, value) {
    setDraft((prev) => ({
      ...prev,
      facebook: {
        ...prev.facebook,
        [name]: value,
      },
    }));
  }

  function normalizePayload() {
    return {
      name: String(draft.name || "").trim(),
      line: {
        enabled: !!draft.line.enabled,
        name: String(draft.line.name || "").trim(),
        channel_secret: String(draft.line.channel_secret || "").trim(),
        channel_access_token: String(draft.line.channel_access_token || "").trim(),
      },
      facebook: {
        enabled: !!draft.facebook.enabled,
        name: String(draft.facebook.name || "").trim(),
        page_id: String(draft.facebook.page_id || "").trim(),
        page_access_token: String(draft.facebook.page_access_token || "").trim(),
        app_secret: String(draft.facebook.app_secret || "").trim(),
        verify_token: String(draft.facebook.verify_token || "").trim(),
      },
    };
  }

  function validateDraft() {
    const platformName = String(draft.name || "").trim();

    if (!platformName) {
      return "กรุณากรอก Platform name";
    }

    if (!draft.line.enabled && !draft.facebook.enabled) {
      return "กรุณาเปิดใช้งานอย่างน้อย 1 channel";
    }

    if (draft.line.enabled) {
      if (
        !String(draft.line.name || "").trim() ||
        !String(draft.line.channel_secret || "").trim() ||
        !String(draft.line.channel_access_token || "").trim()
      ) {
        return "กรุณากรอกข้อมูล LINE ให้ครบ";
      }
    }

    if (draft.facebook.enabled) {
      if (
        !String(draft.facebook.name || "").trim() ||
        !String(draft.facebook.page_id || "").trim() ||
        !String(draft.facebook.verify_token || "").trim() ||
        !String(draft.facebook.app_secret || "").trim() ||
        !String(draft.facebook.page_access_token || "").trim()
      ) {
        return "กรุณากรอกข้อมูล Facebook ให้ครบ";
      }
    }

    return "";
  }

  async function handleSavePlatform() {
    const errorText = validateDraft();
    if (errorText) {
      await Swal.fire({
        icon: "error",
        title: "บันทึกข้อมูลไม่สำเร็จ",
        text: errorText,
        confirmButtonColor: "#2555c0",
      });
      return;
    }

    try {
      setSaving(true);

      const isEdit = !!draft._id;
      const url = isEdit
        ? `/api/admin/platforms/${draft._id}`
        : "/api/admin/platforms";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(normalizePayload()),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      if (!res.ok || !data?.ok) {
        await Swal.fire({
          icon: "error",
          title: "บันทึกข้อมูลไม่สำเร็จ",
          text: data?.message || "Save failed",
          confirmButtonColor: "#2555c0",
        });
        return;
      }

      await loadPlatforms();
      closePlatformModal();

      await Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "บันทึกข้อมูลเรียบร้อยแล้ว",
        confirmButtonColor: "#2555c0",
      });
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "บันทึกข้อมูลไม่สำเร็จ",
        text: "Save failed",
        confirmButtonColor: "#2555c0",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlatform(platform) {
    setActionMenu({ platformId: "", top: 0, left: 0 });

    const result = await Swal.fire({
      icon: "warning",
      title: "Delete Platform",
      text: `คุณต้องการลบ "${platform?.name || "-"}" ใช่หรือไม่`,
      showCancelButton: true,
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#ff3b30",
      cancelButtonColor: "#98A2B3",
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/admin/platforms/${platform._id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      if (!res.ok || !data?.ok) {
        await Swal.fire({
          icon: "error",
          title: "ลบข้อมูลไม่สำเร็จ",
          text: data?.message || "Delete failed",
          confirmButtonColor: "#2555c0",
        });
        return;
      }

      await loadPlatforms();

      await Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "ลบข้อมูลเรียบร้อยแล้ว",
        confirmButtonColor: "#2555c0",
      });
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "ลบข้อมูลไม่สำเร็จ",
        text: "Delete failed",
        confirmButtonColor: "#2555c0",
      });
    }
  }

  async function copyText(text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      await Swal.fire({
        icon: "success",
        title: "Copied",
        text: "คัดลอกข้อมูลเรียบร้อยแล้ว",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "Copy failed",
        text: "คัดลอกข้อมูลไม่สำเร็จ",
        confirmButtonColor: "#2555c0",
      });
    }
  }

  function getWebhookUrl(channel) {
    if (!baseUrl || !channel?._id || !channel?.type) return "";
    const type = String(channel.type || "").toLowerCase();
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/webhook/${type}/${channel._id}`;
  }

  function handleFilterChange(key, value) {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function handleSearch() {
    setAppliedFilters({ ...filters });
  }

  function handleClearAll() {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
  }

  function toggleActionMenu(platformId, event) {
    if (actionMenu.platformId === platformId) {
      setActionMenu({ platformId: "", top: 0, left: 0 });
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    setActionMenu({
      platformId,
      top: rect.bottom + 8,
      left: rect.right - 180,
    });
  }

  const filteredPlatforms = useMemo(() => {
    return (platforms || []).filter((platform) => {
      const lineChannel = findChannelByType(platform, "line");
      const facebookChannel = findChannelByType(platform, "facebook");

      const matchPlatform =
        appliedFilters.platformId === "all"
          ? true
          : String(platform?._id) === appliedFilters.platformId;

      const platformChannelTypes = [
        lineChannel ? "line" : "",
        facebookChannel ? "facebook" : "",
      ].filter(Boolean);

      const matchChannel =
        appliedFilters.channelType === "all"
          ? true
          : platformChannelTypes.includes(appliedFilters.channelType);

      const keyword = String(appliedFilters.keyword || "")
        .trim()
        .toLowerCase();

      const searchText = [
        platform?.name || "",
        getWebhookUrl(lineChannel),
        getWebhookUrl(facebookChannel),
        ...(platformChannelTypes || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchKeyword = !keyword || searchText.includes(keyword);

      return matchPlatform && matchChannel && matchKeyword;
    });
  }, [platforms, appliedFilters, baseUrl]);

  if (loading) return <PageLoading />;

  return (
    <div className="manage-platform-page">
      <div className="manage-platform-page-header">
        <h1 className="manage-platform-page-title">Platform</h1>

        <button
          type="button"
          className="manage-platform-add-btn"
          onClick={openCreatePlatform}
        >
          <PlusIcon />
          <span>Add Platform</span>
        </button>
      </div>

      <div className="manage-platform-filter-card">
        <div className="manage-platform-filter-grid">
          <div className="manage-platform-filter-group">
            <label className="manage-platform-filter-label">Platform</label>
            <select
              className="manage-platform-select"
              value={filters.platformId}
              onChange={(e) => handleFilterChange("platformId", e.target.value)}
            >
              <option value="all">All</option>
              {(platforms || []).map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="manage-platform-filter-group">
            <label className="manage-platform-filter-label">Channel</label>
            <select
              className="manage-platform-select"
              value={filters.channelType}
              onChange={(e) => handleFilterChange("channelType", e.target.value)}
            >
              <option value="all">All</option>
              <option value="line">Line</option>
              <option value="facebook">Facebook</option>
            </select>
          </div>

          <div className="manage-platform-filter-group manage-platform-filter-search">
            <label className="manage-platform-filter-label">Search</label>
            <div className="manage-platform-search-wrap">
              <span className="manage-platform-search-icon">
                <SearchIcon />
              </span>
              <input
                type="text"
                className="manage-platform-search-input"
                placeholder="Search..."
                value={filters.keyword}
                onChange={(e) => handleFilterChange("keyword", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="manage-platform-filter-actions">
          <button
            type="button"
            className="manage-platform-search-btn"
            onClick={handleSearch}
          >
            Search
          </button>

          <button
            type="button"
            className="manage-platform-clear-btn"
            onClick={handleClearAll}
          >
            Clear All
          </button>
        </div>
      </div>

      <div className="manage-platform-table-card">
        <div className="manage-platform-table-wrap">
          <table className="manage-platform-table">
            <thead>
              <tr>
                <th className="manage-platform-center">Platform</th>
                <th className="manage-platform-center">Channel</th>
                <th className="manage-platform-center">Line : URL WEBHOOK</th>
                <th className="manage-platform-center">Facebook : URL WEBHOOK</th>
                <th className="manage-platform-center">Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredPlatforms.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="manage-platform-empty-state">
                      ไม่พบข้อมูล Platform
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPlatforms.map((platform) => {
                  const lineChannel = findChannelByType(platform, "line");
                  const facebookChannel = findChannelByType(platform, "facebook");
                  const lineWebhookUrl = getWebhookUrl(lineChannel);
                  const facebookWebhookUrl = getWebhookUrl(facebookChannel);

                  return (
                    <tr key={platform._id}>
                      <td>{platform.name || "-"}</td>

                      <td className="manage-platform-center">
                        <div className="manage-platform-channel-stack">
                          {lineChannel ? <LineMiniIcon /> : null}
                          {facebookChannel ? <FacebookMiniIcon /> : null}
                        </div>
                      </td>

                      <td>
                        <div className="manage-platform-webhook-cell">
                          <span
                            className="manage-platform-webhook-text"
                            title={lineWebhookUrl || "-"}
                          >
                            {lineWebhookUrl || "-"}
                          </span>

                          {lineWebhookUrl ? (
                            <button
                              type="button"
                              className="manage-platform-copy-btn"
                              onClick={() => copyText(lineWebhookUrl)}
                              aria-label="Copy LINE webhook URL"
                            >
                              <CopyIcon />
                            </button>
                          ) : null}
                        </div>
                      </td>

                      <td>
                        <div className="manage-platform-webhook-cell">
                          <span
                            className="manage-platform-webhook-text"
                            title={facebookWebhookUrl || "-"}
                          >
                            {facebookWebhookUrl || "-"}
                          </span>

                          {facebookWebhookUrl ? (
                            <button
                              type="button"
                              className="manage-platform-copy-btn"
                              onClick={() => copyText(facebookWebhookUrl)}
                              aria-label="Copy Facebook webhook URL"
                            >
                              <CopyIcon />
                            </button>
                          ) : null}
                        </div>
                      </td>

                      <td className="manage-platform-center">
                        <button
                          type="button"
                          className="manage-platform-manage-btn"
                          onClick={(e) => toggleActionMenu(platform._id, e)}
                        >
                          •••
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {portalReady
        ? createPortal(
            <>
              {actionMenu.platformId ? (
                <div
                  className="manage-platform-action-backdrop"
                  onClick={() =>
                    setActionMenu({ platformId: "", top: 0, left: 0 })
                  }
                />
              ) : null}

              {actionMenu.platformId ? (
                <div
                  className="manage-platform-action-dropdown manage-platform-action-dropdown-floating"
                  style={{
                    top: `${actionMenu.top}px`,
                    left: `${actionMenu.left}px`,
                  }}
                >
                  <button
                    type="button"
                    className="manage-platform-action-dropdown-item"
                    onClick={() => {
                      const platform = platforms.find(
                        (item) => item._id === actionMenu.platformId
                      );
                      setActionMenu({ platformId: "", top: 0, left: 0 });
                      if (platform) openEditPlatform(platform);
                    }}
                  >
                    <span className="manage-platform-action-dropdown-icon">
                      <EditIcon />
                    </span>
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    className="manage-platform-action-dropdown-item delete"
                    onClick={() => {
                      const platform = platforms.find(
                        (item) => item._id === actionMenu.platformId
                      );
                      if (platform) handleDeletePlatform(platform);
                    }}
                  >
                    <span className="manage-platform-action-dropdown-icon">
                      <DeleteIcon />
                    </span>
                    <span>Delete</span>
                  </button>
                </div>
              ) : null}
            </>,
            document.body
          )
        : null}

      {platformModalOpen ? (
        <div className="manage-platform-modal-overlay" onClick={closePlatformModal}>
          <div
            className="manage-platform-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="manage-platform-modal-header">
              <h2 className="manage-platform-modal-title">
                {draft._id ? "Edit Platform" : "Add Platform"}
              </h2>

              <button
                type="button"
                className="manage-platform-modal-close"
                onClick={closePlatformModal}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="manage-platform-modal-body">
              <div className="manage-platform-field">
                <label className="manage-platform-label">
                  Platform Name<span className="required">*</span>
                </label>

                <input
                  type="text"
                  className="manage-platform-input"
                  value={draft.name}
                  onChange={(e) => setPlatformName(e.target.value)}
                  placeholder="Platform name"
                />
              </div>

              <div className="manage-platform-field">
                <label className="manage-platform-label">
                  Channel<span className="required">*</span>
                </label>

                <div className="manage-platform-channel-card">
                  <label className="manage-platform-channel-card-head">
                    <span className="manage-platform-channel-card-title-wrap">
                      <input
                        type="checkbox"
                        checked={draft.line.enabled}
                        onChange={(e) => updateLine("enabled", e.target.checked)}
                      />
                      <LineMiniIcon />
                      <span className="manage-platform-channel-card-title">
                        Line
                      </span>
                    </span>
                  </label>

                  {draft.line.enabled ? (
                    <div className="manage-platform-channel-card-body">
                      <div className="manage-platform-channel-card-note">
                        Please enter information link to Messaging API
                      </div>

                      <div className="manage-platform-two-col">
                        <div className="manage-platform-field compact">
                          <label className="manage-platform-label">Channel name</label>
                          <input
                            type="text"
                            className="manage-platform-input"
                            value={draft.line.name}
                            onChange={(e) => updateLine("name", e.target.value)}
                          />
                        </div>

                        <div className="manage-platform-field compact">
                          <label className="manage-platform-label">
                            Channel Secret
                          </label>
                          <input
                            type="text"
                            className="manage-platform-input"
                            value={draft.line.channel_secret}
                            onChange={(e) =>
                              updateLine("channel_secret", e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div className="manage-platform-field compact">
                        <label className="manage-platform-label">
                          Channel Access Token
                        </label>
                        <textarea
                          className="manage-platform-textarea"
                          value={draft.line.channel_access_token}
                          onChange={(e) =>
                            updateLine("channel_access_token", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="manage-platform-channel-card">
                  <label className="manage-platform-channel-card-head">
                    <span className="manage-platform-channel-card-title-wrap">
                      <input
                        type="checkbox"
                        checked={draft.facebook.enabled}
                        onChange={(e) =>
                          updateFacebook("enabled", e.target.checked)
                        }
                      />
                      <FacebookMiniIcon />
                      <span className="manage-platform-channel-card-title">
                        Facebook
                      </span>
                    </span>
                  </label>

                  {draft.facebook.enabled ? (
                    <div className="manage-platform-channel-card-body">
                      <div className="manage-platform-channel-card-note">
                        Please enter information link to Messaging API
                      </div>

                      <div className="manage-platform-two-col">
                        <div className="manage-platform-field compact">
                          <label className="manage-platform-label">Channel name</label>
                          <input
                            type="text"
                            className="manage-platform-input"
                            value={draft.facebook.name}
                            onChange={(e) =>
                              updateFacebook("name", e.target.value)
                            }
                          />
                        </div>

                        <div className="manage-platform-field compact">
                          <label className="manage-platform-label">Page ID</label>
                          <input
                            type="text"
                            className="manage-platform-input"
                            value={draft.facebook.page_id}
                            onChange={(e) =>
                              updateFacebook("page_id", e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div className="manage-platform-two-col">
                        <div className="manage-platform-field compact">
                          <label className="manage-platform-label">
                            Verify Token
                          </label>
                          <input
                            type="text"
                            className="manage-platform-input"
                            value={draft.facebook.verify_token}
                            onChange={(e) =>
                              updateFacebook("verify_token", e.target.value)
                            }
                          />
                        </div>

                        <div className="manage-platform-field compact">
                          <label className="manage-platform-label">
                            App Secret
                          </label>
                          <input
                            type="text"
                            className="manage-platform-input"
                            value={draft.facebook.app_secret}
                            onChange={(e) =>
                              updateFacebook("app_secret", e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div className="manage-platform-field compact">
                        <label className="manage-platform-label">
                          Page Access Token
                        </label>
                        <textarea
                          className="manage-platform-textarea"
                          value={draft.facebook.page_access_token}
                          onChange={(e) =>
                            updateFacebook("page_access_token", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="manage-platform-modal-footer">
              <button
                type="button"
                className="manage-platform-submit-btn"
                disabled={saving}
                onClick={handleSavePlatform}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}