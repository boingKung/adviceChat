// //app/Profile/changePassword/page.jsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
// import TopBar from "@/app/components/topBar";
// import LeftMenu from "@/app/components/leftMenu";
// import SubMenu from "@/app/components/SubMenu";
import Swal from "sweetalert2";
import PageLoading from "@/app/components/PageLoading";
import "./change_password.css";

// const profileMenuItems = [
//   { name: "Edit Profile", url: "/Profile" },
//   { name: "Change Password", url: "/Profile/changePassword" },
// ];

function EyeOpenIcon() {
  return (
    <svg width="22" height="18" viewBox="0 0 22 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M10.75 5C8.67893 5 7 6.67893 7 8.75C7 10.8211 8.67893 12.5 10.75 12.5C12.8211 12.5 14.5 10.8211 14.5 8.75C14.5 6.67893 12.8211 5 10.75 5ZM8.5 8.75C8.5 7.50736 9.50736 6.5 10.75 6.5C11.9926 6.5 13 7.50736 13 8.75C13 9.99264 11.9926 11 10.75 11C9.50736 11 8.5 9.99264 8.5 8.75Z" fill="#6B7280"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M10.75 0C6.23587 0 3.19529 2.7042 1.43057 4.99686L1.39874 5.0382C0.999638 5.55653 0.63206 6.03392 0.382687 6.5984C0.115645 7.20287 0 7.86169 0 8.75C0 9.63831 0.115645 10.2971 0.382687 10.9016C0.632062 11.4661 0.999641 11.9435 1.39875 12.4618L1.43057 12.5031C3.19529 14.7958 6.23587 17.5 10.75 17.5C15.2641 17.5 18.3047 14.7958 20.0694 12.5031L20.1012 12.4618C20.5004 11.9435 20.8679 11.4661 21.1173 10.9016C21.3844 10.2971 21.5 9.63831 21.5 8.75C21.5 7.86169 21.3844 7.20287 21.1173 6.5984C20.8679 6.03391 20.5004 5.55652 20.1012 5.03818L20.0694 4.99686C18.3047 2.7042 15.2641 0 10.75 0ZM2.61922 5.9118C4.24864 3.79492 6.90036 1.5 10.75 1.5C14.5996 1.5 17.2514 3.79492 18.8808 5.9118C19.3194 6.48159 19.5763 6.82206 19.7452 7.20455C19.9032 7.56202 20 7.99894 20 8.75C20 9.50107 19.9032 9.93798 19.7452 10.2955C19.5763 10.6779 19.3194 11.0184 18.8808 11.5882C17.2514 13.7051 14.5996 16 10.75 16C6.90036 16 4.24864 13.7051 2.61922 11.5882C2.18064 11.0184 1.92374 10.6779 1.75476 10.2955C1.59684 9.93798 1.5 9.50107 1.5 8.75C1.5 7.99894 1.59684 7.56202 1.75476 7.20455C1.92374 6.82206 2.18063 6.48159 2.61922 5.9118Z" fill="#6B7280"/>
    </svg>
  );
}

function EyeClosedIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2.68936 6.70456C2.52619 6.32384 2.08528 6.14747 1.70456 6.31064C1.32384 6.47381 1.14747 6.91472 1.31064 7.29544L2 7L2.68936 6.70456ZM15.5872 13.3287L15.3125 12.6308V12.6308L15.5872 13.3287ZM9.04145 13.7377C9.26736 13.3906 9.16904 12.926 8.82185 12.7001C8.47466 12.4742 8.01008 12.5725 7.78417 12.9197L8.41281 13.3287L9.04145 13.7377ZM6.37136 15.091C6.14545 15.4381 6.24377 15.9027 6.59096 16.1286C6.93815 16.3545 7.40273 16.2562 7.62864 15.909L7 15.5L6.37136 15.091ZM22.6894 7.29544C22.8525 6.91472 22.6762 6.47381 22.2954 6.31064C21.9147 6.14747 21.4738 6.32384 21.3106 6.70456L22 7L22.6894 7.29544ZM19 11.1288L18.4867 10.582V10.582L19 11.1288ZM19.9697 13.1592C20.2626 13.4521 20.7374 13.4521 21.0303 13.1592C21.3232 12.8663 21.3232 12.3914 21.0303 12.0985L20.5 12.6288L19.9697 13.1592ZM11.25 16.5C11.25 16.9142 11.5858 17.25 12 17.25C12.4142 17.25 12.75 16.9142 12.75 16.5H12H11.25ZM16.3714 15.909C16.5973 16.2562 17.0619 16.3545 17.409 16.1286C17.7562 15.9027 17.8545 15.4381 17.6286 15.091L17 15.5L16.3714 15.909ZM5.53033 11.6592C5.82322 11.3663 5.82322 10.8914 5.53033 10.5985C5.23744 10.3056 4.76256 10.3056 4.46967 10.5985L5 11.1288L5.53033 11.6592ZM2.96967 12.0985C2.67678 12.3914 2.67678 12.8663 2.96967 13.1592C3.26256 13.4521 3.73744 13.4521 4.03033 13.1592L3.5 12.6288L2.96967 12.0985ZM12 14V13.25C8.77611 13.25 6.46133 11.6446 4.9246 9.98966C4.15645 9.16243 3.59325 8.33284 3.22259 7.71014C3.03769 7.3995 2.90187 7.14232 2.8134 6.96537C2.76919 6.87696 2.73689 6.80875 2.71627 6.76411C2.70597 6.7418 2.69859 6.7254 2.69411 6.71533C2.69187 6.7103 2.69036 6.70684 2.68957 6.70503C2.68917 6.70413 2.68896 6.70363 2.68892 6.70355C2.68891 6.70351 2.68893 6.70357 2.68901 6.70374C2.68904 6.70382 2.68913 6.70403 2.68915 6.70407C2.68925 6.7043 2.68936 6.70456 2 7C1.31064 7.29544 1.31077 7.29575 1.31092 7.29609C1.31098 7.29624 1.31114 7.2966 1.31127 7.2969C1.31152 7.29749 1.31183 7.2982 1.31218 7.299C1.31287 7.30062 1.31376 7.30266 1.31483 7.30512C1.31698 7.31003 1.31988 7.31662 1.32353 7.32483C1.33083 7.34125 1.34115 7.36415 1.35453 7.39311C1.38127 7.45102 1.42026 7.5332 1.47176 7.63619C1.57469 7.84206 1.72794 8.13175 1.93366 8.47736C2.34425 9.16716 2.96855 10.0876 3.8254 11.0103C5.53867 12.8554 8.22389 14.75 12 14.75V14ZM15.5872 13.3287L15.3125 12.6308C14.3421 13.0128 13.2417 13.25 12 13.25V14V14.75C13.4382 14.75 14.7246 14.4742 15.8619 14.0266L15.5872 13.3287ZM8.41281 13.3287L7.78417 12.9197L6.37136 15.091L7 15.5L7.62864 15.909L9.04145 13.7377L8.41281 13.3287ZM22 7C21.3106 6.70456 21.3107 6.70441 21.3108 6.70427C21.3108 6.70423 21.3108 6.7041 21.3109 6.70402C21.3109 6.70388 21.311 6.70376 21.311 6.70368C21.3111 6.70352 21.3111 6.70349 21.3111 6.7036C21.311 6.7038 21.3107 6.70452 21.3101 6.70576C21.309 6.70823 21.307 6.71275 21.3041 6.71924C21.2983 6.73223 21.2889 6.75309 21.2758 6.78125C21.2495 6.83757 21.2086 6.92295 21.1526 7.03267C21.0406 7.25227 20.869 7.56831 20.6354 7.9432C20.1669 8.69516 19.4563 9.67197 18.4867 10.582L19 11.1288L19.5133 11.6757C20.6023 10.6535 21.3917 9.56587 21.9085 8.73646C22.1676 8.32068 22.36 7.9668 22.4889 7.71415C22.5533 7.58775 22.602 7.48643 22.6353 7.41507C22.6519 7.37939 22.6647 7.35118 22.6737 7.33104C22.6782 7.32097 22.6818 7.31292 22.6844 7.30696C22.6857 7.30398 22.6867 7.30153 22.6876 7.2996C22.688 7.29864 22.6883 7.29781 22.6886 7.29712C22.6888 7.29677 22.6889 7.29646 22.689 7.29618C22.6891 7.29604 22.6892 7.29585 22.6892 7.29578C22.6893 7.29561 22.6894 7.29544 22 7ZM19 11.1288L18.4867 10.582C17.6277 11.3882 16.5739 12.1343 15.3125 12.6308L15.5872 13.3287L15.8619 14.0266C17.3355 13.4466 18.5466 12.583 19.5133 11.6757L19 11.1288ZM19 11.1288L18.4697 11.6592L19.9697 13.1592L20.5 12.6288L21.0303 12.0985L19.5303 10.5985L19 11.1288ZM12 14H11.25V16.5H12H12.75V14H12ZM15.5872 13.3287L14.9586 13.7377L16.3714 15.909L17 15.5L17.6286 15.091L16.2158 12.9197L15.5872 13.3287ZM5 11.1288L4.46967 10.5985L2.96967 12.0985L3.5 12.6288L4.03033 13.1592L5.53033 11.6592L5 11.1288Z" fill="#1C274C"/>
    </svg>
  );
}

function RuleItem({ label, active }) {
  return (
    <div className={`rule-pass ${active ? "active" : ""}`}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g clipPath="url(#clip0_rule)">
          <path d="M7.9987 14.6654C4.3168 14.6654 1.33203 11.6806 1.33203 7.9987C1.33203 4.3168 4.3168 1.33203 7.9987 1.33203C11.6806 1.33203 14.6654 4.3168 14.6654 7.9987C14.6654 11.6806 11.6806 14.6654 7.9987 14.6654ZM7.33376 10.6654L12.0478 5.95132L11.105 5.00851L7.33376 8.77976L5.44817 6.8941L4.50536 7.83696L7.33376 10.6654Z" fill="currentColor"/>
        </g>
        <defs>
          <clipPath id="clip0_rule">
            <rect width="16" height="16" fill="white"/>
          </clipPath>
        </defs>
      </svg>
      {label}
    </div>
  );
}

export default function ChangePasswordPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [changingPassword, setChangingPassword] = useState(false);
  const [user, setUser] = useState(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleUnauthorized = () => {
    router.replace("/login");
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);

        const res = await fetch("/api/profile", {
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
          await Swal.fire({
            icon: "error",
            title: "เกิดข้อผิดพลาด",
            text: data?.error || "โหลดข้อมูลโปรไฟล์ไม่สำเร็จ",
            confirmButtonColor: "#2555c0",
          });
          return;
        }

        setUser(data?.user || null);
      } catch (err) {
        console.error(err);
        await Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด",
          text: "โหลดข้อมูลโปรไฟล์ไม่สำเร็จ",
          confirmButtonColor: "#2555c0",
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const handleChangePasswordForm = (key, value) => {
    setPasswordForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const togglePassword = (key) => {
    setShowPassword((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const rules = useMemo(() => {
    const current = passwordForm.currentPassword || "";
    const next = passwordForm.newPassword || "";
    const confirm = passwordForm.confirmPassword || "";

    return [
      {
        key: "length",
        label: "10 or more characters",
        active: next.length >= 10,
      },
      {
        key: "upperLower",
        label: "Upper and lowercase letters",
        active: /[a-z]/.test(next) && /[A-Z]/.test(next),
      },
      {
        key: "number",
        label: "At least one number",
        active: /\d/.test(next),
      },
      {
        key: "special",
        label: "Must have special characters",
        active: /[^A-Za-z0-9]/.test(next),
      },
      {
        key: "different",
        label: "New password must be different",
        active: next.length > 0 && current.length > 0 && next !== current,
      },
      {
        key: "confirmMatch",
        label: "Confirm password must match",
        active: confirm.length > 0 && next === confirm,
      },
    ];
  }, [passwordForm]);

  const canSavePassword = rules.every((rule) => rule.active) && !changingPassword;

  const handleChangePassword = async () => {
    if (!canSavePassword) return;

    try {
      setChangingPassword(true);
      setError("");
      setMessage("");

      const res = await fetch("/api/profile/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(passwordForm),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!res.ok) {
        await Swal.fire({
          icon: "error",
          title: "เปลี่ยนรหัสผ่านไม่สำเร็จ",
          text: data?.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ",
          confirmButtonColor: "#2555c0",
        });
        return;
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setShowPassword({
        current: false,
        next: false,
        confirm: false,
      });

      await Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว",
        confirmButtonColor: "#2555c0",
      });
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "เปลี่ยนรหัสผ่านไม่สำเร็จ",
        confirmButtonColor: "#2555c0",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  // if (loading) return <PageLoading />;

  return (
    <div className="profile-page page-with-submenu">
      {loading ? <PageLoading /> : null}
      <button
        className="profile-back-button"
        type="button"
        onClick={() => router.back()}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M8.59873 14.1192L13.1887 18.7092C13.3761 18.8955 13.6295 19 13.8937 19C14.1579 19 14.4114 18.8955 14.5987 18.7092C14.6925 18.6162 14.7669 18.5056 14.8176 18.3838C14.8684 18.2619 14.8945 18.1312 14.8945 17.9992C14.8945 17.8672 14.8684 17.7365 14.8176 17.6146C14.7669 17.4928 14.6925 17.3822 14.5987 17.2892L9.99873 12.7092C9.905 12.6162 9.83061 12.5056 9.77984 12.3838C9.72907 12.2619 9.70293 12.1312 9.70293 11.9992C9.70293 11.8672 9.72907 11.7365 9.77984 11.6146C9.83061 11.4928 9.905 11.3822 9.99873 11.2892L14.5987 6.70921C14.787 6.52223 14.8934 6.26811 14.8943 6.00274C14.8952 5.73738 14.7907 5.48251 14.6037 5.29421C14.4168 5.1059 14.1626 4.99959 13.8973 4.99865C13.6319 4.99771 13.377 5.10223 13.1887 5.28921L8.59873 9.87921C8.03693 10.4417 7.72137 11.2042 7.72137 11.9992C7.72137 12.7942 8.03693 13.5567 8.59873 14.1192Z" fill="currentColor"/>
        </svg>
        ย้อนกลับ
      </button>

      {/* <TopBar user={user} />
      <LeftMenu />
      <SubMenu title="Profile" items={profileMenuItems} /> */}

      <div className="profile-main">
        <div className="profile-card">
          <div className="profile-title">Change Password</div>

          <div className="profile-form">
            <label className="profile-label">Current password</label>
            <div className="profile-input-wrap">
              <input
                type={showPassword.current ? "text" : "password"}
                className="profile-input with-eye"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  handleChangePasswordForm("currentPassword", e.target.value)
                }
              />
              <button
                type="button"
                className="password-eye-btn"
                onClick={() => togglePassword("current")}
              >
                {showPassword.current ? <EyeOpenIcon /> : <EyeClosedIcon />}
              </button>
            </div>

            <label className="profile-label">New password</label>
            <div className="profile-input-wrap">
              <input
                type={showPassword.next ? "text" : "password"}
                className="profile-input with-eye"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  handleChangePasswordForm("newPassword", e.target.value)
                }
              />
              <button
                type="button"
                className="password-eye-btn"
                onClick={() => togglePassword("next")}
              >
                {showPassword.next ? <EyeOpenIcon /> : <EyeClosedIcon />}
              </button>
            </div>

            <label className="profile-label">Confirm new password</label>
            <div className="profile-input-wrap">
              <input
                type={showPassword.confirm ? "text" : "password"}
                className="profile-input with-eye"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  handleChangePasswordForm("confirmPassword", e.target.value)
                }
              />
              <button
                type="button"
                className="password-eye-btn"
                onClick={() => togglePassword("confirm")}
              >
                {showPassword.confirm ? <EyeOpenIcon /> : <EyeClosedIcon />}
              </button>
            </div>
          </div>

          <div className="profile-section-title">Account</div>

          <div className="rule-for-change">
            {rules.map((rule) => (
              <RuleItem
                key={rule.key}
                label={rule.label}
                active={rule.active}
              />
            ))}
          </div>

          {error ? <div className="profile-error">{error}</div> : null}
          {message ? <div className="profile-success">{message}</div> : null}

          <div className="profile-actions">
            <button
              type="button"
              className="profile-primary-btn"
              onClick={() => router.push("/Profile")}
            >
              Change my account
            </button>

            <button
              type="button"
              className="profile-outline-blue-btn"
              onClick={handleChangePassword}
              disabled={!canSavePassword}
            >
              {changingPassword ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}