//app/Profile/page.jsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PageLoading from "@/app/components/PageLoading";
import Swal from "sweetalert2";
import "./profile.css";

export default function ProfilePage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const fileInputRef = useRef(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    imageUrl: "",
  });

  const handleUnauthorized = () => {
    router.replace("/login");
  };
  
  const showErrorAlert = async (text) => {
    await Swal.fire({
      icon: "error",
      title: "เกิดข้อผิดพลาด",
      text,
      confirmButtonColor: "#2555c0",
    });
  };

  const showSuccessAlert = async (text) => {
    await Swal.fire({
      icon: "success",
      title: "สำเร็จ",
      text,
      timer: 1600,
      showConfirmButton: false,
    });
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
          await showErrorAlert(data?.error || "โหลดข้อมูลโปรไฟล์ไม่สำเร็จ");
          return;
        }

        const nextUser = data?.user || null;
        // setUser(nextUser);
        setForm({
          firstName: nextUser?.firstName || "",
          lastName: nextUser?.lastName || "",
          email: nextUser?.email || "",
          imageUrl: nextUser?.imageUrl || "",
        });
      } catch (err) {
        console.error(err);
        await showErrorAlert("โหลดข้อมูลโปรไฟล์ไม่สำเร็จ");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  const handleChangeForm = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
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

  const handleSaveProfile = async () => {
    try {
      setSaving(true);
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
          await showErrorAlert(uploadData?.error || "อัปโหลดรูปไม่สำเร็จ");
          setSaving(false);
          return;
        }
        console.log("uploadData : ",uploadData);

        finalImageUrl = uploadData.imageUrl || "";
        console.log("finalImageUrl : ",finalImageUrl);
      }
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          imageUrl: finalImageUrl,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      if (!res.ok) {
        await showErrorAlert(data?.error || "บันทึกข้อมูลไม่สำเร็จ");
        return;
      }

      setForm((prev) => ({
        ...prev,
        firstName: data?.user?.firstName || "",
        lastName: data?.user?.lastName || "",
        imageUrl: data?.user?.imageUrl || "",
      }));
      setSelectedImageFile(null);
      await showSuccessAlert("บันทึกข้อมูลเรียบร้อยแล้ว");
    } catch (err) {
      console.error(err);
      await showErrorAlert("บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const initials = `${form.firstName || ""} ${form.lastName || ""}`
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="profile-page page-with-submenu">
      {loading ? <PageLoading /> : null}
      <button className="profile-back-button" type="button" onClick={() => router.back()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M8.59873 14.1192L13.1887 18.7092C13.3761 18.8955 13.6295 19 13.8937 19C14.1579 19 14.4114 18.8955 14.5987 18.7092C14.6925 18.6162 14.7669 18.5056 14.8176 18.3838C14.8684 18.2619 14.8945 18.1312 14.8945 17.9992C14.8945 17.8672 14.8684 17.7365 14.8176 17.6146C14.7669 17.4928 14.6925 17.3822 14.5987 17.2892L9.99873 12.7092C9.905 12.6162 9.83061 12.5056 9.77984 12.3838C9.72907 12.2619 9.70293 12.1312 9.70293 11.9992C9.70293 11.8672 9.72907 11.7365 9.77984 11.6146C9.83061 11.4928 9.905 11.3822 9.99873 11.2892L14.5987 6.70921C14.787 6.52223 14.8934 6.26811 14.8943 6.00274C14.8952 5.73738 14.7907 5.48251 14.6037 5.29421C14.4168 5.1059 14.1626 4.99959 13.8973 4.99865C13.6319 4.99771 13.377 5.10223 13.1887 5.28921L8.59873 9.87921C8.03693 10.4417 7.72137 11.2042 7.72137 11.9992C7.72137 12.7942 8.03693 13.5567 8.59873 14.1192Z" fill="currentColor"/>
        </svg>
        ย้อนกลับ
      </button>

      <div className="profile-main">
        <div className="profile-card">
          <div className="profile-title">
            Profile
          </div>

          <div className="profile-banner">
            <div 
              className="profile-avatar-wrap"
              onClick={handlePickImage}
            >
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
                title="Edit avatar"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M0 24V19.6364H24V24H0ZM2.4 17.4545V12.8182L15.84 0.627273C16.06 0.427273 16.315 0.272727 16.605 0.163636C16.895 0.0545455 17.2 0 17.52 0C17.84 0 18.15 0.0545455 18.45 0.163636C18.75 0.272727 19.02 0.436364 19.26 0.654545L20.91 2.18182C21.15 2.38182 21.325 2.61818 21.435 2.89091C21.545 3.16364 21.6 3.44545 21.6 3.73636C21.6 4.00909 21.545 4.27727 21.435 4.54091C21.325 4.80455 21.15 5.04545 20.91 5.26364L7.5 17.4545H2.4ZM17.52 5.23636L19.2 3.70909L17.52 2.18182L15.84 3.70909L17.52 5.23636Z" fill="#175CD3"/>
                </svg>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="profile-hidden-file"
                  onChange={handleImageChange}
                />
              </button>
            </div>
          </div>

          <div className="profile-form">
            <label className="profile-label">
              First name<span className="required">*</span>
            </label>
            <input
              type="text"
              className="profile-input"
              value={form.firstName}
              onChange={(e) => handleChangeForm("firstName", e.target.value)}
            />

            <label className="profile-label">
              Last name<span className="required">*</span>
            </label>
            <input
              type="text"
              className="profile-input"
              value={form.lastName}
              onChange={(e) => handleChangeForm("lastName", e.target.value)}
            />

            <label className="profile-label">
              E-mail<span className="required">*</span>
            </label>
            <input
              type="email"
              className="profile-input disabled"
              value={form.email}
              readOnly
            />
          </div>

          <div className="profile-actions">
            <button
              type="button"
              className="profile-outline-blue-btn"
              onClick={handleSaveProfile}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}