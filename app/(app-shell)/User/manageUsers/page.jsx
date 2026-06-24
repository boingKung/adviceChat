//app/User/manageUsers/page.jsx
"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import PageLoading from "@/app/components/PageLoading";
import Swal from "sweetalert2";
import "./manage_users.css";

const EMPTY_INVITE_FORM = {
  email: "",
  roleId: "",
  platformIds: [],
  channelTypes: [],
};

const EMPTY_EDIT_USER_FORM = {
  _id: "",
  imageUrl: "",
  firstName: "",
  lastName: "",
  email: "",
  roleId: "",
  platformIds: [],
  channelTypes: [],
};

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

function PermissionCheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="8" fill="#475467" />
      <path
        d="M6 9.1L8 11.1L12.2 6.9"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getChannelIcon(channelType) {
  const t = String(channelType || "").toLowerCase();

  if (t === "line") return "/image/line_icon.png";
  if (t === "facebook" || t === "messenger") {
    return "/image/messenger_icon.png";
  }

  return "/image/line_icon.png";
}

function ChannelIcon({ channelType, alt = "" }) {
  return (
    <img
      src={getChannelIcon(channelType)}
      alt={alt || channelType || "channel"}
      className="channel-type-image"
    />
  );
}

function InfoIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.75 11C12.75 10.5858 12.4142 10.25 12 10.25C11.5858 10.25 11.25 10.5858 11.25 11V17C11.25 17.4142 11.5858 17.75 12 17.75C12.4142 17.75 12.75 17.4142 12.75 17V11Z" fill="#6B7280"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M12 1.25C6.06294 1.25 1.25 6.06294 1.25 12C1.25 17.9371 6.06294 22.75 12 22.75C17.9371 22.75 22.75 17.9371 22.75 12C22.75 6.06294 17.9371 1.25 12 1.25ZM2.75 12C2.75 6.89137 6.89137 2.75 12 2.75C17.1086 2.75 21.25 6.89137 21.25 12C21.25 17.1086 17.1086 21.25 12 21.25C6.89137 21.25 2.75 17.1086 2.75 12Z" fill="#6B7280"/>
      <path d="M13 8C13 8.55228 12.5523 9 12 9C11.4477 9 11 8.55228 11 8C11 7.44772 11.4477 7 12 7C12.5523 7 13 7.44772 13 8Z" fill="#6B7280"/>
    </svg>

  );
}

function UserAvatar({ imageUrl = "", firstName = "", lastName = "" }) {
  const initials = `${firstName || ""} ${lastName || ""}`.trim().charAt(0).toUpperCase();

  if (imageUrl) {
    return <img src={imageUrl} alt="user" className="manage-user-avatar" />;
  }

  return <div className="manage-user-avatar-fallback">{initials || "U"}</div>;
}

function EditUserAvatar({ imageUrl = "", firstName = "", lastName = "" }) {
  const initials = `${firstName || ""} ${lastName || ""}`.trim().charAt(0).toUpperCase();

  if (imageUrl) {
    return <img src={imageUrl} alt="user" className="edit-user-avatar" />;
  }

  return <div className="edit-user-avatar-fallback">{initials || "U"}</div>;
}

function EditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <g clipPath="url(#clip0_edit_user)">
        <path d="M15.3242 3.63548C15.3056 3.51748 15.1162 2.45748 14.3482 1.68348C13.5769 0.928815 12.5129 0.742149 12.3942 0.723482C12.2362 0.697482 12.0749 0.730815 11.9396 0.814815C11.8922 0.844149 11.1969 1.27948 9.82422 2.44015C10.5302 2.68948 11.4429 3.12215 12.1829 3.84615C12.9256 4.57282 13.3696 5.46682 13.6242 6.16015C14.7709 4.82015 15.2022 4.14148 15.2309 4.09482C15.3162 3.95815 15.3496 3.79482 15.3242 3.63548Z" fill="#374151"/>
        <path d="M8.63522 3.48242C7.91989 4.12776 7.08722 4.91176 6.13389 5.85842C2.09188 9.87176 1.03189 11.4764 0.988552 11.5424C0.927885 11.6358 0.891219 11.7431 0.882552 11.8538L0.669885 14.5678C0.655219 14.7624 0.725219 14.9531 0.863219 15.0911C0.988552 15.2164 1.15855 15.2864 1.33522 15.2864C1.35189 15.2864 1.36922 15.2864 1.38655 15.2844L4.12055 15.0738C4.23055 15.0651 4.33655 15.0298 4.42922 14.9704C4.49589 14.9278 6.11122 13.8751 10.1526 9.86242C11.1272 8.89442 11.9312 8.05176 12.5892 7.33109C12.4886 6.89842 12.1372 5.66376 11.2526 4.79909C10.3552 3.92109 9.06455 3.57709 8.63522 3.48242Z" fill="#374151"/>
      </g>
      <defs>
        <clipPath id="clip0_edit_user">
          <rect width="16" height="16" fill="white"/>
        </clipPath>
      </defs>
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M13.9987 2.66666H11.932C11.6131 1.11572 10.2488 0.002 8.66534 0H7.332C5.74859 0.002 4.38428 1.11572 4.06534 2.66666H1.99869C1.6305 2.66666 1.33203 2.96513 1.33203 3.33331C1.33203 3.7015 1.6305 4 1.99869 4H2.66534V12.6667C2.66756 14.5067 4.15866 15.9978 5.99869 16H9.99869C11.8387 15.9978 13.3298 14.5067 13.332 12.6667V4H13.9987C14.3669 4 14.6653 3.70153 14.6653 3.33334C14.6653 2.96516 14.3669 2.66666 13.9987 2.66666ZM7.33203 11.3333C7.33203 11.7015 7.03356 12 6.66537 12C6.29716 12 5.99869 11.7015 5.99869 11.3333V7.33334C5.99869 6.96516 6.29716 6.66669 6.66534 6.66669C7.03353 6.66669 7.332 6.96516 7.332 7.33334V11.3333H7.33203ZM9.99869 11.3333C9.99869 11.7015 9.70022 12 9.33203 12C8.96384 12 8.66538 11.7015 8.66538 11.3333V7.33334C8.66538 6.96516 8.96384 6.66669 9.33203 6.66669C9.70022 6.66669 9.99869 6.96516 9.99869 7.33334V11.3333ZM5.44603 2.66666C5.72959 1.86819 6.48472 1.33434 7.33203 1.33331H8.66538C9.51269 1.33434 10.2678 1.86819 10.5514 2.66666H5.44603Z" fill="#FF3B30"/>
    </svg>
  );
}

export default function ManageUsersPage() {
  const router = useRouter();
  
  const editUserFileInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [editUserImageFile, setEditUserImageFile] = useState(null);
  const [users, setUsers] = useState([]);
  const [filterOptions, setFilterOptions] = useState(EMPTY_INVITE_FORM);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    platformId: "all",
    channelType: "all",
    status: "all",
    keyword: "",
  });

  const [appliedFilters, setAppliedFilters] = useState({
    platformId: "all",
    channelType: "all",
    status: "all",
    keyword: "",
  });

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: "",
    roleId: "",
    platformIds: [],
    channelTypes: [],
  });
  const [rolePermissionOpen, setRolePermissionOpen] = useState(false);
  const [rolePermissionLoading, setRolePermissionLoading] = useState(false);
  const [rolePermissionError, setRolePermissionError] = useState("");
  const [rolePermissionData, setRolePermissionData] = useState({
    roles: [],
    rows: [],
  });

  const [portalReady, setPortalReady] = useState(false);
  const [actionMenu, setActionMenu] = useState({
    userId: "",
    top: 0,
    left: 0,
  });

  const [editUserModalOpen, setEditUserModalOpen] = useState(false);
  const [editUserForm, setEditUserForm] = useState(EMPTY_EDIT_USER_FORM);
  const [savingEditUser, setSavingEditUser] = useState(false);
  const [sendingEmail,setSendingEmail] = useState(false);

  const toggleActionMenu = (userId, event) => {
    if (actionMenu.userId === userId) {
      setActionMenu({ userId: "", top: 0, left: 0 });
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    setActionMenu({
      userId,
      top: rect.bottom + 8,
      left: rect.right - 180,
    });
  };

  const openEditUserModal = (user) => {
    setEditUserForm({
      _id: user?._id || "",
      imageUrl: user?.imageUrl || "",
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      roleId: user?.roleId || "",
      platformIds: Array.isArray(user?.platformIds) ? user.platformIds : [],
      channelTypes: Array.isArray(user?.channelTypes) ? user.channelTypes : [],
    });
    setEditUserImageFile(null);
    setEditUserModalOpen(true);
  };

  const closeEditUserModal = () => {
    if (savingEditUser) return;
    setEditUserModalOpen(false);
    setEditUserImageFile(null);
    setEditUserForm(EMPTY_EDIT_USER_FORM);
  };

  const toggleEditPlatform = (platformId) => {
    setEditUserForm((prev) => {
      const current = prev.platformIds || [];
      const exists = current.includes(platformId);

      return {
        ...prev,
        platformIds: exists
          ? current.filter((id) => id !== platformId)
          : [...current, platformId],
      };
    });
  };

  const toggleEditChannelType = (type) => {
    setEditUserForm((prev) => {
      const current = prev.channelTypes || [];
      const exists = current.includes(type);

      return {
        ...prev,
        channelTypes: exists
          ? current.filter((item) => item !== type)
          : [...current, type],
      };
    });
  };
  const handlePickEditUserImage = () => {
    editUserFileInputRef.current?.click();
  };

  const handleEditUserImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);

    setEditUserImageFile(file);
    setEditUserForm((prev) => ({
      ...prev,
      imageUrl: previewUrl,
    }));
  };

  const handleDeleteUser = async (user) => {
    setActionMenu({ userId: "", top: 0, left: 0 });

    const result = await Swal.fire({
      icon: "warning",
      title: "ยืนยันการลบ User",
      text: `คุณต้องการลบ "${user?.email || "-"}" ใช่หรือไม่`,
      showCancelButton: true,
      confirmButtonText: "ตกลง",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#00C400",
      cancelButtonColor: "#98A2B3",
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/manage-users/${user._id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!res.ok) {
        throw new Error(data?.error || "ลบ User ไม่สำเร็จ");
      }

      setUsers((prev) => prev.filter((item) => item._id !== user._id));

      await Swal.fire({
        icon: "success",
        title: "ลบข้อมูลเรียบร้อยแล้ว",
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "ลบข้อมูลไม่สำเร็จ",
        text: err?.message || "เกิดข้อผิดพลาด",
        confirmButtonColor: "#2555c0",
      });
    }
  };
  const handleSaveEditUser = async () => {
    try {
      setSavingEditUser(true);
      let finalImageUrl =
        editUserForm.imageUrl && !editUserForm.imageUrl.startsWith("blob:")
          ? editUserForm.imageUrl.trim()
          : "";

      if (editUserImageFile) {
        const formData = new FormData();
        formData.append("file", editUserImageFile);

        const uploadRes = await fetch("/api/upload/profile-image", {
          method: "POST",
          body: formData,
          credentials: "include",
        });

        const uploadData = await uploadRes.json().catch(() => ({}));

        if (!uploadRes.ok) {
          throw new Error(uploadData?.error || "อัปโหลดรูปไม่สำเร็จ");
        }

        finalImageUrl = uploadData.imageUrl || "";
      }
      const res = await fetch(`/api/manage-users/${editUserForm._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          firstName: editUserForm.firstName.trim(),
          lastName: editUserForm.lastName.trim(),
          email: editUserForm.email.trim(),
          imageUrl: finalImageUrl,
          roleId: editUserForm.roleId,
          platformIds: editUserForm.platformIds,
          channels: editUserForm.channelTypes,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!res.ok) {
        throw new Error(data?.error || "บันทึกข้อมูลไม่สำเร็จ");
      }

      const savedUser = data?.user;
      if (savedUser) {
        setUsers((prev) =>
          prev.map((item) => (item._id === savedUser._id ? savedUser : item))
        );
      }

      closeEditUserModal();

      await Swal.fire({
        icon: "success",
        title: "แก้ไขข้อมูลเรียบร้อยแล้ว",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "บันทึกข้อมูลไม่สำเร็จ",
        text: err?.message || "เกิดข้อผิดพลาด",
        confirmButtonColor: "#2555c0",
      });
    } finally {
      setSavingEditUser(false);
    }
  };

  const handleUnauthorized = () => {
    router.replace("/login");
  };
  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError("");

        const [meRes, usersRes] = await Promise.all([
          fetch("/api/auth/me", {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }),
          fetch("/api/manage-users", {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        const meData = await meRes.json().catch(() => ({}));
        const usersData = await usersRes.json().catch(() => ({}));

        if (meRes.status === 401 || usersRes.status === 401) {
          handleUnauthorized();
          return;
        }

        if (!meRes.ok) {
          throw new Error(meData?.error || "โหลดข้อมูลผู้ใช้ไม่สำเร็จ");
        }

        if (!usersRes.ok) {
          throw new Error(usersData?.error || "โหลดข้อมูล Users ไม่สำเร็จ");
        }

        if (cancelled) return;

        setUsers(Array.isArray(usersData?.users) ? usersData.users : []);
        setFilterOptions(
          usersData?.filters || {
            platforms: [],
            roles: [],
            channelTypes: [],
          }
        );
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError(err?.message || "โหลดข้อมูล Users ไม่สำเร็จ");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const filteredUsers = useMemo(() => {
    const keyword = (appliedFilters.keyword || "").trim().toLowerCase();

    return users.filter((item) => {
      const matchPlatform =
        appliedFilters.platformId === "all"
          ? true
          : item.platformIds.includes(appliedFilters.platformId);

      const matchChannel =
        appliedFilters.channelType === "all"
          ? true
          : item.channelTypes.includes(appliedFilters.channelType);

      const matchStatus =
        appliedFilters.status === "all"
          ? true
          : item.statusKey === appliedFilters.status;

      const searchText = [
        item.firstName,
        item.lastName,
        item.email,
        item.roleName,
        ...(item.platformNames || []),
        ...(item.channelTypes || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchKeyword = !keyword || searchText.includes(keyword);

      return matchPlatform && matchChannel && matchStatus && matchKeyword;
    });
  }, [users, appliedFilters]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSearch = () => {
    setAppliedFilters({ ...filters });
  };

  const handleClearAll = () => {
    const next = {
      platformId: "all",
      channelType: "all",
      status: "all",
      keyword: "",
    };
    setFilters(next);
    setAppliedFilters(next);
  };

  const openInviteModal = () => {
    setInviteForm(EMPTY_INVITE_FORM);
    setInviteModalOpen(true);
  };

  const closeInviteModal = () => {
    setInviteModalOpen(false);
    setInviteForm(EMPTY_INVITE_FORM);
  };

  const toggleInviteChannelType = (type) => {
    setInviteForm((prev) => {
      const exists = prev.channelTypes.includes(type);
      return {
        ...prev,
        channelTypes: exists
          ? prev.channelTypes.filter((item) => item !== type)
          : [...prev.channelTypes, type],
      };
    });
  };

  const toggleInvitePlatform = (platformId) => {
    setInviteForm((prev) => {
      const current = prev.platformIds || [];
      const exists = current.includes(platformId);

      return {
        ...prev,
        platformIds: exists
          ? current.filter((id) => id !== platformId)
          : [...current, platformId],
      };
    });
  };

  const handleInviteSubmit = async () => {
    try {
      setSendingEmail(true);
      const res = await fetch("/api/manage-users/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: inviteForm.email.trim(),
          roleId: inviteForm.roleId,
          platformIds: inviteForm.platformIds,
          channels: inviteForm.channelTypes,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setSendingEmail(false);
        throw new Error(data?.error || "ส่งคำเชิญไม่สำเร็จ");
      }

      closeInviteModal();

      await Swal.fire({
        icon: "success",
        title: "Invite user",
        text: "ส่งอีเมลเชิญเรียบร้อยแล้ว",
        confirmButtonColor: "#2555c0",
      });
      setSendingEmail(false);
    } catch (err) {
      closeInviteModal();
      await Swal.fire({
        icon: "error",
        title: "Invite user",
        text: err?.message || "ส่งคำเชิญไม่สำเร็จ",
        confirmButtonColor: "#2555c0",
      });
      setSendingEmail(false);
    }
  };

  const openRolePermissionModal = async () => {
    try {
      setRolePermissionOpen(true);
      setRolePermissionLoading(true);
      setRolePermissionError("");

      const res = await fetch("/api/manage-users/role-permissions", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!res.ok) {
        throw new Error(data?.error || "โหลดข้อมูล Role permissions ไม่สำเร็จ");
      }

      setRolePermissionData({
        roles: Array.isArray(data?.roles) ? data.roles : [],
        rows: Array.isArray(data?.rows) ? data.rows : [],
      });
    } catch (err) {
      console.error(err);
      setRolePermissionError(err?.message || "โหลดข้อมูล Role permissions ไม่สำเร็จ");
    } finally {
      setRolePermissionLoading(false);
    }
  };

  const closeRolePermissionModal = () => {
    setRolePermissionOpen(false);
  };


  return (
    <div className="settings-page">
      {loading ? <PageLoading /> : null}

      <div className="manage-users-page-header">
        <h1 className="manage-users-page-title">User ({users.length})</h1>

        <button
          type="button"
          className="manage-users-invite-btn"
          onClick={openInviteModal}
        >
          <PlusIcon />
          <span>Invite</span>
        </button>
      </div>

      <div className="manage-users-filter-card">
        <div className="manage-users-filter-grid">
          <div className="manage-users-field">
            <label className="manage-users-label">Platform</label>
            <select
              className="manage-users-select"
              value={filters.platformId}
              onChange={(e) =>
                handleFilterChange("platformId", e.target.value)
              }
            >
              <option value="all">All Platform</option>
              {(filterOptions.platforms || []).map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="manage-users-field">
            <label className="manage-users-label">Channel</label>
            <select
              className="manage-users-select"
              value={filters.channelType}
              onChange={(e) =>
                handleFilterChange("channelType", e.target.value)
              }
            >
              <option value="all">All Channel</option>
              {(filterOptions.channelTypes || []).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="manage-users-field">
            <label className="manage-users-label">Status</label>
            <select
              className="manage-users-select"
              value={filters.status}
              onChange={(e) =>
                handleFilterChange("status", e.target.value)
              }
            >
              <option value="all">All Status</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="manage-users-field manage-users-field-search">
            <label className="manage-users-label">Search</label>
            <div className="manage-users-search-wrap">
              <span className="manage-users-search-icon">
                <SearchIcon />
              </span>
              <input
                type="text"
                className="manage-users-search-input"
                placeholder="Search..."
                value={filters.keyword}
                onChange={(e) =>
                  handleFilterChange("keyword", e.target.value)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
              />
            </div>
          </div>
        </div>

        <div className="manage-users-filter-actions">
          <button
            type="button"
            className="manage-users-search-btn"
            onClick={handleSearch}
          >
            Search
          </button>

          <button
            type="button"
            className="manage-users-clear-btn"
            onClick={handleClearAll}
          >
            Clear All
          </button>
        </div>
      </div>

      {error ? <div className="manage-users-error-box">{error}</div> : null}

      <div className="manage-users-table-card">
        <div className="manage-users-table-wrap">
          <table className="manage-users-table">
            <thead>
              <tr>
                <th className="col-profile">Profile</th>
                <th className="col-first-name">First name</th>
                <th className="col-last-name">Last name</th>
                <th className="col-email">Email</th>
                <th className="col-platform">Platform</th>
                <th className="col-channel">Channel</th>
                <th className="col-active-load">Active Load</th>
                <th className="col-role">Role</th>
                <th className="col-status">Status</th>
                <th className="col-manage">Manage</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length > 0 ? (
                filteredUsers.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div className="manage-user-avatar-cell">
                        <UserAvatar
                          imageUrl={item.imageUrl}
                          firstName={item.firstName}
                          lastName={item.lastName}
                        />
                      </div>
                    </td>
                    <td>{item.firstName || "-"}</td>
                    <td>{item.lastName || "-"}</td>
                    <td>{item.email || "-"}</td>
                    <td>{(item.platformNames || []).join(", ") || "-"}</td>
                    <td>
                      <div className="manage-user-channel-icons">
                        {(item.channelTypes || []).map((type) => (
                          <ChannelIcon
                            key={`${item._id}-${type}`}
                            channelType={type}
                            alt={type}
                          />
                        ))}
                      </div>
                    </td>
                    <td className="manage-user-center">{item.activeLoad}</td>
                    <td>{item.roleName || "-"}</td>
                    <td className="manage-user-center">
                      <span className={`manage-user-status-badge ${item.statusKey}`}>
                        <span className="manage-user-status-dot" />
                        <span>{item.statusLabel}</span>
                      </span>
                    </td>
                    <td className="manage-user-center">
                      <button
                        type="button"
                        className="manage-user-manage-btn"
                        onClick={(e) => toggleActionMenu(item._id, e)}
                      >
                        •••
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" className="manage-users-empty">
                    ไม่พบข้อมูล Users
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      { portalReady
        ? createPortal(
            <>
              {actionMenu.userId ? (
                <div
                  className="user-action-backdrop"
                  onClick={() => setActionMenu({ userId: "", top: 0, left: 0 })}
                />
              ) : null}

              {actionMenu.userId ? (
                <div
                  className="user-action-dropdown user-action-dropdown-floating"
                  style={{
                    top: `${actionMenu.top}px`,
                    left: `${actionMenu.left}px`,
                  }}
                >
                  <button
                    type="button"
                    className="user-action-dropdown-item"
                    onClick={() => {
                      const user = users.find((item) => item._id === actionMenu.userId);
                      setActionMenu({ userId: "", top: 0, left: 0 });
                      if (user) openEditUserModal(user);
                    }}
                  >
                    <span className="user-action-dropdown-icon">
                      <EditIcon />
                    </span>
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    className="user-action-dropdown-item delete"
                    onClick={() => {
                      const user = users.find((item) => item._id === actionMenu.userId);
                      if (user) handleDeleteUser(user);
                    }}
                  >
                    <span className="user-action-dropdown-icon">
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

      {editUserModalOpen ? (
        <div className="invite-user-modal-overlay" onClick={closeEditUserModal}>
          <div
            className="invite-user-modal edit-user-modal edit-user-modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="invite-user-modal-header">
              <h2 className="invite-user-modal-title">Edit user</h2>

              <button
                type="button"
                className="invite-user-modal-close"
                onClick={closeEditUserModal}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="invite-user-modal-body">
              {/* Profile */}
              <div className="invite-user-field">
                <label className="invite-user-label">Profile</label>

                <div className="edit-user-profile-block">
                  <div className="edit-user-avatar-wrap">
                    <EditUserAvatar
                      imageUrl={editUserForm.imageUrl}
                      firstName={editUserForm.firstName}
                      lastName={editUserForm.lastName}
                    />

                    <button
                      type="button"
                      className="edit-user-avatar-edit-btn"
                      title="Change profile image"
                      onClick={handlePickEditUserImage}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M3 17.25V21H6.75L17.81 9.94L14.06 6.19L3 17.25ZM20.71 7.04C21.1 6.65 21.1 6.02 20.71 5.63L18.37 3.29C17.98 2.9 17.35 2.9 16.96 3.29L15.13 5.12L18.88 8.87L20.71 7.04Z"
                          fill="#2555C0"
                        />
                      </svg>
                    </button>

                    <input
                      ref={editUserFileInputRef}
                      type="file"
                      accept="image/*"
                      className="edit-user-hidden-file"
                      onChange={handleEditUserImageChange}
                    />
                  </div>

                  {/* <div className="edit-user-profile-note">
                    Upload profile image (optional)
                  </div> */}
                </div>
              </div>

              {/* First + Last name */}
              <div className="edit-user-two-col">
                <div className="invite-user-field">
                  <label className="invite-user-label">
                    First name<span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="invite-user-input"
                    value={editUserForm.firstName}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({
                        ...prev,
                        firstName: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="invite-user-field">
                  <label className="invite-user-label">
                    Last name<span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="invite-user-input"
                    value={editUserForm.lastName}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({
                        ...prev,
                        lastName: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {/* Email + Role */}
              <div className="edit-user-two-col">
                <div className="invite-user-field">
                  <label className="invite-user-label">
                    E-mail<span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="invite-user-input"
                    value={editUserForm.email}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="invite-user-field">
                  <label className="invite-user-label invite-user-label-inline">
                    <span className="invite-user-label-with-icon">
                      <button
                        type="button"
                        className="invite-user-role-info-btn"
                        onClick={openRolePermissionModal}
                        aria-label="View role permissions"
                      >
                        <InfoIcon />
                      </button>
                      <span>
                        Role<span className="required">*</span>
                      </span>
                    </span>
                  </label>

                  <select
                    className="invite-user-select"
                    value={editUserForm.roleId}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({
                        ...prev,
                        roleId: e.target.value,
                      }))
                    }
                  >
                    <option value="">Select Role</option>
                    {(filterOptions.roles || []).map((role) => (
                      <option key={role._id} value={role._id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Platform + Channel */}
              <div className="edit-user-two-col edit-user-checklist-row">
                <div className="invite-user-field">
                  <label className="invite-user-label">
                    Platform<span className="required">*</span>
                  </label>

                  <div className="edit-user-check-grid">
                    {(filterOptions.platforms || []).map((item) => {
                      const checked = (editUserForm.platformIds || []).includes(item._id);

                      return (
                        <label
                          key={item._id}
                          className={`edit-user-check-card ${checked ? "checked" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEditPlatform(item._id)}
                          />
                          <span>{item.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="invite-user-field">
                  <label className="invite-user-label">
                    Channel<span className="required">*</span>
                  </label>

                  <div className="edit-user-check-grid edit-user-channel-grid">
                    {(filterOptions.channelTypes || []).map((item) => {
                      const checked = (editUserForm.channelTypes || []).includes(item.value);

                      return (
                        <label
                          key={item.value}
                          className={`edit-user-check-card ${checked ? "checked" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEditChannelType(item.value)}
                          />

                          <span className="invite-user-channel-icon-wrap">
                            <ChannelIcon channelType={item.value} alt={item.label} />
                          </span>

                          <span>{item.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="invite-user-modal-footer">
              <button
                type="button"
                className="invite-user-submit-btn"
                onClick={handleSaveEditUser}
                disabled={
                  savingEditUser ||
                  !editUserForm.firstName.trim() ||
                  !editUserForm.lastName.trim() ||
                  !editUserForm.email.trim() ||
                  !editUserForm.roleId ||
                  editUserForm.platformIds.length === 0 ||
                  editUserForm.channelTypes.length === 0
                }
              >
                {savingEditUser ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {inviteModalOpen ? (
        <div className="invite-user-modal-overlay" onClick={closeInviteModal}>
          <div
            className="invite-user-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="invite-user-modal-header">
              <h2 className="invite-user-modal-title">Invite user</h2>

              <button
                type="button"
                className="invite-user-modal-close"
                onClick={closeInviteModal}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="invite-user-modal-body">
              <div className="invite-user-field">
                <label className="invite-user-label">
                  E-mail<span className="required">*</span>
                </label>
                <input
                  type="text"
                  className="invite-user-input"
                  placeholder="Email address or name"
                  value={inviteForm.email}
                  onChange={(e) =>
                    setInviteForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="invite-user-field">
                <label className="invite-user-label invite-user-label-inline">
                  <span className="invite-user-label-with-icon">
                    <button
                      type="button"
                      className="invite-user-role-info-btn"
                      onClick={openRolePermissionModal}
                      aria-label="View role permissions"
                    >
                      <InfoIcon />
                    </button>

                    <span>
                      Role<span className="required">*</span>
                    </span>
                  </span>
                </label>
                <select
                  className="invite-user-select"
                  value={inviteForm.roleId}
                  onChange={(e) =>
                    setInviteForm((prev) => ({
                      ...prev,
                      roleId: e.target.value,
                    }))
                  }
                >
                  <option value="">Select Role</option>
                  {(filterOptions.roles || []).map((role) => (
                    <option key={role._id} value={role._id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="invite-user-field">
                <label className="invite-user-label">
                  Platform<span className="required">*</span>
                </label>

                <div className="invite-user-platform-list">
                  {(filterOptions.platforms || []).map((item) => {
                    const checked = (inviteForm.platformIds || []).includes(item._id);

                    return (
                      <label
                        key={item._id}
                        className="invite-user-platform-option"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInvitePlatform(item._id)}
                        />

                        <span>{item.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="invite-user-field">
                <label className="invite-user-label">
                  Channel<span className="required">*</span>
                </label>

                <div className="invite-user-channel-list">
                  {(filterOptions.channelTypes || []).map((item) => {
                    const checked = inviteForm.channelTypes.includes(item.value);

                    return (
                      <label
                        key={item.value}
                        className="invite-user-channel-option"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInviteChannelType(item.value)}
                        />

                        <span className="invite-user-channel-icon-wrap">
                          <ChannelIcon channelType={item.value} alt={item.label} />
                        </span>

                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="invite-user-modal-footer">
              <button
                type="button"
                className="invite-user-submit-btn"
                onClick={handleInviteSubmit}
                disabled={
                  !inviteForm.email.trim() ||
                  !inviteForm.roleId ||
                  inviteForm.platformIds.length === 0 ||
                  inviteForm.channelTypes.length === 0 ||
                  sendingEmail
                }
              >
                Invite
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {rolePermissionOpen ? (
        <div
          className="role-permission-modal-overlay"
          onClick={closeRolePermissionModal}
        >
          <div
            className="role-permission-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="role-permission-modal-header">
              <h2 className="role-permission-modal-title">Role permissions</h2>

              <button
                type="button"
                className="role-permission-modal-close"
                onClick={closeRolePermissionModal}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="role-permission-modal-body">
              {rolePermissionLoading ? (
                <div className="role-permission-modal-loading">Loading...</div>
              ) : rolePermissionError ? (
                <div className="role-permission-modal-error">
                  {rolePermissionError}
                </div>
              ) : (
                <div className="role-permission-table-wrap">
                  <table className="role-permission-table">
                    <thead>
                      <tr>
                        <th className="role-permission-col-label">Permissions</th>
                        {(rolePermissionData.roles || []).map((role) => (
                          <th key={role._id} className="role-permission-col-role">
                            {role.name}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {(rolePermissionData.rows || []).map((row) => (
                        <tr key={row.code}>
                          <td className="role-permission-label-cell">
                            {row.label}
                          </td>

                          {(rolePermissionData.roles || []).map((role) => (
                            <td
                              key={`${row.code}-${role._id}`}
                              className="role-permission-check-cell"
                            >
                              {row.byRole?.[role._id] ? <PermissionCheckIcon /> : null}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}