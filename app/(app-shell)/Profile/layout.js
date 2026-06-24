//app/(app-shell)/Profile/layout.js
"use client";

import SubMenu from "@/app/components/SubMenu";

const profileMenuItems = [
  { name: "Edit Profile", url: "/Profile", disabled: false },
  { name: "Change Password", url: "/Profile/changePassword", disabled: false },
];

export default function ProfileLayout({ children }) {
  return (
    <div className="page-with-submenu profile-layout-shell">
      <SubMenu title="Profile" items={profileMenuItems} />
      <div className="section-main profile-section-main">
        <div className="section-content profile-section-content">
          {children}
        </div>
      </div>
    </div>
  );
}
