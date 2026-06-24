//app/User/managePermission/page.jsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import PageLoading from "@/app/components/PageLoading";
import "./manage_permission.css";

const EMPTY_ROLE_FORM = {
  _id: "",
  name: "",
  permissions: [],
};

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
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
function EditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <g clipPath="url(#clip0_edit_role)">
        <path d="M15.3242 3.63548C15.3056 3.51748 15.1162 2.45748 14.3482 1.68348C13.5769 0.928815 12.5129 0.742149 12.3942 0.723482C12.2362 0.697482 12.0749 0.730815 11.9396 0.814815C11.8922 0.844149 11.1969 1.27948 9.82422 2.44015C10.5302 2.68948 11.4429 3.12215 12.1829 3.84615C12.9256 4.57282 13.3696 5.46682 13.6242 6.16015C14.7709 4.82015 15.2022 4.14148 15.2309 4.09482C15.3162 3.95815 15.3496 3.79482 15.3242 3.63548Z" fill="#374151"/>
        <path d="M8.63522 3.48242C7.91989 4.12776 7.08722 4.91176 6.13389 5.85842C2.09188 9.87176 1.03189 11.4764 0.988552 11.5424C0.927885 11.6358 0.891219 11.7431 0.882552 11.8538L0.669885 14.5678C0.655219 14.7624 0.725219 14.9531 0.863219 15.0911C0.988552 15.2164 1.15855 15.2864 1.33522 15.2864C1.35189 15.2864 1.36922 15.2864 1.38655 15.2844L4.12055 15.0738C4.23055 15.0651 4.33655 15.0298 4.42922 14.9704C4.49589 14.9278 6.11122 13.8751 10.1526 9.86242C11.1272 8.89442 11.9312 8.05176 12.5892 7.33109C12.4886 6.89842 12.1372 5.66376 11.2526 4.79909C10.3552 3.92109 9.06455 3.57709 8.63522 3.48242Z" fill="#374151"/>
      </g>
      <defs>
        <clipPath id="clip0_edit_role">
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

export default function ManagePermissionPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  // const [user, setUser] = useState(null);
  const [roles, setRoles] = useState([]);
  const [permissionCatalog, setPermissionCatalog] = useState([]);
  const [error, setError] = useState("");
  // const [actionMenuRoleId, setActionMenuRoleId] = useState("");
  const [actionMenu, setActionMenu] = useState({
    roleId: "",
    top: 0,
    left: 0,
  });
  const [filters, setFilters] = useState({
    role: "all",
    keyword: "",
  });

  const [appliedFilters, setAppliedFilters] = useState({
    role: "all",
    keyword: "",
  });

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleForm, setRoleForm] = useState(EMPTY_ROLE_FORM);
  const [savingRole, setSavingRole] = useState(false);
  const [portalReady, setPortalReady] = useState(false);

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

        const [profileRes, rolesRes] = await Promise.all([
          fetch("/api/profile", {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }),
          fetch("/api/manage-permission", {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        const profileData = await profileRes.json().catch(() => ({}));
        const rolesData = await rolesRes.json().catch(() => ({}));

        if (profileRes.status === 401 || rolesRes.status === 401) {
          handleUnauthorized();
          return;
        }

        if (!profileRes.ok) {
          throw new Error(profileData?.error || "โหลดข้อมูลผู้ใช้ไม่สำเร็จ");
        }

        if (!rolesRes.ok) {
          throw new Error(rolesData?.error || "โหลดข้อมูล Permission Role ไม่สำเร็จ");
        }

        if (cancelled) return;

        // setUser(profileData?.user || null);
        setRoles(Array.isArray(rolesData?.roles) ? rolesData.roles : []);
        setPermissionCatalog(
          Array.isArray(rolesData?.permissionCatalog)
            ? rolesData.permissionCatalog
            : []
        );
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError(err?.message || "โหลดข้อมูล Permission Role ไม่สำเร็จ");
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

  const roleOptions = useMemo(() => {
    return roles.map((role) => role.name).filter(Boolean);
  }, [roles]);

  const filteredRoles = useMemo(() => {
    const keyword = (appliedFilters.keyword || "").trim().toLowerCase();
    const selectedRole = appliedFilters.role || "all";

    return roles.filter((role) => {
      const matchRole =
        selectedRole === "all" ? true : role.name === selectedRole;

      const permissionText = Array.isArray(role.permissionLabels)
        ? role.permissionLabels.join(" ").toLowerCase()
        : "";

      const rawPermissionText = Array.isArray(role.permissions)
        ? role.permissions.join(" ").toLowerCase()
        : "";

      const matchKeyword =
        !keyword ||
        (role.name || "").toLowerCase().includes(keyword) ||
        permissionText.includes(keyword) ||
        rawPermissionText.includes(keyword);

      return matchRole && matchKeyword;
    });
  }, [roles, appliedFilters]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSearch = () => {
    setAppliedFilters({
      role: filters.role,
      keyword: filters.keyword,
    });
  };

  const handleClearAll = () => {
    const next = {
      role: "all",
      keyword: "",
    };
    setFilters(next);
    setAppliedFilters(next);
  };
  
  const openAddRoleModal = () => {
    // setActionMenuRoleId("");
    setRoleForm(EMPTY_ROLE_FORM);
    setRoleModalOpen(true);
  };

  const toggleActionMenu = (roleId, event) => {
    if (actionMenu.roleId === roleId) {
      setActionMenu({ roleId: "", top: 0, left: 0 });
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    setActionMenu({
      roleId,
      top: rect.bottom + 8,
      left: rect.right - 180, // 180 คือความกว้างขั้นต่ำของ popup
    });
  };

  const handleDeleteRole = async (role) => {
    // setActionMenuRoleId("");

    const result = await Swal.fire({
      icon: "warning",
      title: "ยืนยันการลบ Role",
      text: `คุณต้องการลบ "${role?.name || "-"}" ใช่หรือไม่`,
      showCancelButton: true,
      confirmButtonText: "ตกลง",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#00C400",
      cancelButtonColor: "#98A2B3",
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/manage-permission/${role._id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!res.ok) {
        throw new Error(data?.error || "ลบ Role ไม่สำเร็จ");
      }

      setRoles((prev) => prev.filter((item) => item._id !== role._id));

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

  const openEditRoleModal = (role) => {
    setRoleForm({
      _id: role?._id || "",
      name: role?.name || "",
      permissions: Array.isArray(role?.permissions) ? role.permissions : [],
    });
    setRoleModalOpen(true);
  };

  const closeRoleModal = () => {
    if (savingRole) return;
    setRoleModalOpen(false);
    setRoleForm(EMPTY_ROLE_FORM);
  };

  const handleRoleNameChange = (value) => {
    setRoleForm((prev) => ({
      ...prev,
      name: value,
    }));
  };

  const togglePermission = (permissionCode) => {
    setRoleForm((prev) => {
      const currentPermissions = Array.isArray(prev.permissions)
        ? prev.permissions
        : [];

      const exists = currentPermissions.includes(permissionCode);

      return {
        ...prev,
        permissions: exists
          ? currentPermissions.filter((item) => item !== permissionCode)
          : [...currentPermissions, permissionCode],
      };
    });
  };

  const handleSaveRole = async () => {
    const roleName = String(roleForm?.name || "").trim();

    if (!roleName) {
      await Swal.fire({
        icon: "warning",
        title: "กรุณาระบุชื่อ Role",
        confirmButtonColor: "#2555c0",
      });
      return;
    }

    try {
      setSavingRole(true);

      const isEditMode = Boolean(roleForm?._id);
      const endpoint = isEditMode
        ? `/api/manage-permission/${roleForm._id}`
        : "/api/manage-permission";

      const method = isEditMode ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          name: roleName,
          permissions: roleForm.permissions,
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

      const savedRole = data?.role || null;

      if (savedRole) {
        setRoles((prev) => {
          if (isEditMode) {
            return prev.map((item) =>
              item._id === savedRole._id ? savedRole : item
            );
          }

          return [...prev, savedRole].sort((a, b) =>
            (a.name || "").localeCompare(b.name || "")
          );
        });
      }

      setRoleModalOpen(false);
      setRoleForm(EMPTY_ROLE_FORM);

      await Swal.fire({
        icon: "success",
        title: isEditMode
          ? "แก้ไขข้อมูลเรียบร้อยแล้ว"
          : "เพิ่ม Role เรียบร้อยแล้ว",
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
      setSavingRole(false);
    }
  };

  return (
    <div className="settings-page">
      {loading ? <PageLoading /> : null}
      <div className="permission-page-header">
        <h1 className="permission-page-title">Permission Role</h1>

        <button
          type="button"
          className="permission-add-btn"
          onClick={openAddRoleModal}
        >
          + Add Role
        </button>
      </div>

      <div className="permission-filter-card">
        <div className="permission-filter-grid">
          <div className="permission-field permission-field-role">
            <label className="permission-label">Permission Role</label>
            <select
              className="permission-select"
              value={filters.role}
              onChange={(e) => handleFilterChange("role", e.target.value)}
            >
              <option value="all">All</option>
              {roleOptions.map((roleName) => (
                <option key={roleName} value={roleName}>
                  {roleName}
                </option>
              ))}
            </select>
          </div>

          <div className="permission-field permission-field-search">
            <label className="permission-label">Search</label>
            <div className="permission-search-wrap">
              <span className="permission-search-icon">
                <SearchIcon />
              </span>
              <input
                type="text"
                className="permission-search-input"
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

        <div className="permission-filter-actions">
          <button
            type="button"
            className="permission-search-btn"
            onClick={handleSearch}
          >
            Search
          </button>

          <button
            type="button"
            className="permission-clear-btn"
            onClick={handleClearAll}
          >
            Clear All
          </button>
        </div>
      </div>

      {error ? <div className="permission-error-box">{error}</div> : null}

      <div className="permission-table-card">
        <div className="permission-table-wrap">
          <table className="permission-table">
            <thead>
              <tr>
                <th className="col-role">Role</th>
                <th className="col-permissions">Permissions</th>
                <th className="col-action">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoles.length > 0 ? (
                filteredRoles.map((role) => (
                  <tr key={role._id}>
                    <td className="permission-role-name">{role.name}</td>
                    <td className="permission-role-permissions">
                      {(role.permissionLabels || []).join(", ")}
                    </td>
                    <td className="permission-role-action">
                      <div className="permission-action-wrap">
                        <button
                          type="button"
                          className="permission-action-btn"
                          onClick={(e) => toggleActionMenu(role._id, e)}
                          aria-label={`Action for ${role.name}`}
                        >
                          •••
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="3" className="permission-empty">
                    ไม่พบข้อมูล Permission Role
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {portalReady
      ? createPortal(
          <>
            {actionMenu.roleId ? (
              <div
                className="permission-action-backdrop"
                onClick={() =>
                  setActionMenu({ roleId: "", top: 0, left: 0 })
                }
              />
            ) : null}

            {actionMenu.roleId ? (
              <div
                className="permission-action-dropdown permission-action-dropdown-floating"
                style={{
                  top: `${actionMenu.top}px`,
                  left: `${actionMenu.left}px`,
                }}
              >
                <button
                  type="button"
                  className="permission-action-dropdown-item"
                  onClick={() => {
                    const role = roles.find(
                      (item) => item._id === actionMenu.roleId
                    );
                    setActionMenu({ roleId: "", top: 0, left: 0 });
                    if (role) openEditRoleModal(role);
                  }}
                >
                  <span className="permission-action-dropdown-icon">
                    <EditIcon />
                  </span>
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  className="permission-action-dropdown-item delete"
                  onClick={() => {
                    const role = roles.find(
                      (item) => item._id === actionMenu.roleId
                    );
                    if (role) handleDeleteRole(role);
                  }}
                >
                  <span className="permission-action-dropdown-icon">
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

      {roleModalOpen ? (
        <div className="permission-modal-overlay" onClick={closeRoleModal}>
          <div
            className="permission-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="permission-modal-header">
              <h2 className="permission-modal-title">
                {roleForm._id ? "Edit Role" : "Add Role"}
              </h2>

              <button
                type="button"
                className="permission-modal-close"
                onClick={closeRoleModal}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="permission-modal-body">
              <div className="permission-modal-field">
                <label className="permission-modal-label">
                  Role Name<span className="required">*</span>
                </label>
                <input
                  type="text"
                  className="permission-modal-input"
                  value={roleForm.name}
                  onChange={(e) => handleRoleNameChange(e.target.value)}
                />
              </div>

              <div className="permission-modal-section-title">Permission</div>

              <div className="permission-modal-table-wrap">
                <table className="permission-modal-table">
                  <thead>
                    <tr>
                      <th>List</th>
                      <th>Permission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {permissionCatalog.map((permission) => {
                      const checked = roleForm.permissions.includes(permission.code);

                      return (
                        <tr key={permission.code}>
                          <td>{permission.label}</td>
                          <td className="permission-modal-check-cell">
                            <input
                              type="checkbox"
                              className="permission-modal-checkbox"
                              checked={checked}
                              onChange={() => togglePermission(permission.code)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="permission-modal-footer">
              <button
                type="button"
                className="permission-modal-save-btn"
                onClick={handleSaveRole}
                disabled={savingRole}
              >
                {savingRole ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}