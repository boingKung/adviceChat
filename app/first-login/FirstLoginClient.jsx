//app/first-login/FirstLoginClient.jsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import Swal from "sweetalert2";
import PageLoading from "@/app/components/PageLoading";
import "./first_login.css";

function EyeOpenIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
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
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M7.9987 14.6654C4.3168 14.6654 1.33203 11.6806 1.33203 7.9987C1.33203 4.3168 4.3168 1.33203 7.9987 1.33203C11.6806 1.33203 14.6654 4.3168 14.6654 7.9987C14.6654 11.6806 11.6806 14.6654 7.9987 14.6654ZM7.33376 10.6654L12.0478 5.95132L11.105 5.00851L7.33376 8.77976L5.44817 6.8941L4.50536 7.83696L7.33376 10.6654Z"
          fill="currentColor"
        />
      </svg>
      {label}
    </div>
  );
}

export default function FirstLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tokenError, setTokenError] = useState("");
  const [selectedImageFile, setSelectedImageFile] = useState(null);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    imageUrl: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState({
    next: false,
    confirm: false,
  });

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setTokenError("");

        if (!token) {
          if (!cancelled) {
            setTokenError("ลิงก์สำหรับตั้งค่าบัญชีไม่ถูกต้อง");
          }
          return;
        }

        const res = await fetch(
          `/api/auth/invite/validate?token=${encodeURIComponent(token)}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          if (!cancelled) {
            setTokenError(data?.error || "ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว");
          }
          return;
        }

        if (!cancelled) {
          setForm((prev) => ({
            ...prev,
            email: data?.email || "",
          }));
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setTokenError("ตรวจสอบลิงก์ไม่สำเร็จ");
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
  }, [token]);

  const handleChangeForm = (key, value) => {
    setForm((prev) => ({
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

  const handlePickImage = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);

    setSelectedImageFile(file);
    setForm((prev) => ({
      ...prev,
      imageUrl: previewUrl,
    }));
  };

  const rules = useMemo(() => {
    const next = form.newPassword || "";
    const confirm = form.confirmPassword || "";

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
        key: "confirmMatch",
        label: "Confirm password must match",
        active: confirm.length > 0 && next === confirm,
      },
    ];
  }, [form.newPassword, form.confirmPassword]);

  const canSave =
    form.firstName.trim() &&
    form.lastName.trim() &&
    form.email.trim() &&
    rules.every((rule) => rule.active) &&
    !saving &&
    !loading &&
    !tokenError;

  const initials = `${form.firstName || ""} ${form.lastName || ""}`
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleSubmit = async () => {
    if (!canSave) return;

    try {
      setSaving(true);

      // ถ้ายังไม่มี upload API จริง ให้ส่งค่าว่างไปก่อนได้
      let finalImageUrl =
        form.imageUrl && !form.imageUrl.startsWith("blob:")
          ? form.imageUrl
          : "";

      if (selectedImageFile) {
        const formData = new FormData();
        formData.append("file", selectedImageFile);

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

      const res = await fetch("/api/auth/complete-invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          token,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          password: form.newPassword,
          imageUrl: finalImageUrl,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        await Swal.fire({
          icon: "error",
          title: "ตั้งค่าบัญชีไม่สำเร็จ",
          text: data?.error || "ตั้งค่าบัญชีไม่สำเร็จ",
          confirmButtonColor: "#2555c0",
        });
        return;
      }

      await Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "ตั้งค่าบัญชีเรียบร้อยแล้ว",
        confirmButtonColor: "#2555c0",
      });

      router.replace("/selectPlatforms");
    } catch (err) {
      console.error(err);
      await Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: "ตั้งค่าบัญชีไม่สำเร็จ",
        confirmButtonColor: "#2555c0",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="first-login-page">
      {loading ? <PageLoading /> : null}

      <div className="first-login-main">
        <div className="first-login-card">
          <div className="first-login-title">First Login Setup</div>

          {tokenError ? (
            <div className="first-login-invalid-box">
              <div className="profile-error">{tokenError}</div>

              <div className="profile-actions">
                <button
                  type="button"
                  className="profile-outline-blue-btn"
                  onClick={() => router.replace("/login")}
                >
                  ไปหน้า Login
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="profile-banner">
                <div className="profile-avatar-wrap">
                  {form.imageUrl ? (
                    <img
                      src={form.imageUrl}
                      alt="profile"
                      className="profile-avatar"
                    />
                  ) : (
                    <div className="profile-avatar-fallback">
                      {initials || "U"}
                    </div>
                  )}

                  <button
                    type="button"
                    className="profile-avatar-edit"
                    title="Upload avatar"
                    onClick={handlePickImage}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M0 24V19.6364H24V24H0ZM2.4 17.4545V12.8182L15.84 0.627273C16.06 0.427273 16.315 0.272727 16.605 0.163636C16.895 0.0545455 17.2 0 17.52 0C17.84 0 18.15 0.0545455 18.45 0.163636C18.75 0.272727 19.02 0.436364 19.26 0.654545L20.91 2.18182C21.15 2.38182 21.325 2.61818 21.435 2.89091C21.545 3.16364 21.6 3.44545 21.6 3.73636C21.6 4.00909 21.545 4.27727 21.435 4.54091C21.325 4.80455 21.15 5.04545 20.91 5.26364L7.5 17.4545H2.4ZM17.52 5.23636L19.2 3.70909L17.52 2.18182L15.84 3.70909L17.52 5.23636Z"
                        fill="#175CD3"
                      />
                    </svg>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="first-login-hidden-file"
                    onChange={handleImageChange}
                  />
                </div>
              </div>

              <div className="profile-form">
                <div className="first-login-name-row">
                  <div>
                    <label className="profile-label">
                      First name<span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      className="profile-input"
                      value={form.firstName}
                      onChange={(e) =>
                        handleChangeForm("firstName", e.target.value)
                      }
                    />
                  </div>

                  <div>
                    <label className="profile-label">
                      Last name<span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      className="profile-input"
                      value={form.lastName}
                      onChange={(e) =>
                        handleChangeForm("lastName", e.target.value)
                      }
                    />
                  </div>
                </div>

                <label className="profile-label">
                  E-mail<span className="required">*</span>
                </label>
                <input
                  type="email"
                  className="profile-input disabled"
                  value={form.email}
                  readOnly
                />

                <label className="profile-label">
                  New password<span className="required">*</span>
                </label>
                <div className="profile-input-wrap">
                  <input
                    type={showPassword.next ? "text" : "password"}
                    className="profile-input with-eye"
                    value={form.newPassword}
                    onChange={(e) =>
                      handleChangeForm("newPassword", e.target.value)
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

                <label className="profile-label">
                  Confirm password<span className="required">*</span>
                </label>
                <div className="profile-input-wrap">
                  <input
                    type={showPassword.confirm ? "text" : "password"}
                    className="profile-input with-eye"
                    value={form.confirmPassword}
                    onChange={(e) =>
                      handleChangeForm("confirmPassword", e.target.value)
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

              <div className="profile-actions">
                <button
                  type="button"
                  className="profile-outline-blue-btn"
                  onClick={handleSubmit}
                  disabled={!canSave}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}