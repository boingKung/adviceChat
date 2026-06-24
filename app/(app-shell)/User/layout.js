//app/(app-shell)/User/layout.js
"use client";

import SubMenu from "@/app/components/SubMenu";

const settingsMenuItems = [
  { name: "General", url: "/User/settings", disabled: true },
  {
    name: "Account Channel",
    url: "/User/manageAccountChannel",
    disabled: true,
  },
  { name: "Users", url: "/User/manageUsers", disabled: false },
  { name: "Group Chat", url: "/User/manageGroupChat", disabled: true },
  { name: "Live Chat", url: "/User/manageLiveChat", disabled: true },
  {
    name: "Contact field",
    url: "/User/manageContactField",
    disabled: true,
  },
  { name: "Tags", url: "/User/manageTags", disabled: true },
  { name: "API", url: "/User/manageApi", disabled: true },
  {
    name: "Integrations",
    url: "/User/manageIntegrations",
    disabled: true,
  },
  {
    name: "Permission Role",
    url: "/User/managePermission",
    disabled: false,
  },
  { name: "Platform", url: "/User/managePlatforms", disabled: false },
];

export default function UserLayout({ children }) {
  return (
    <div className="page-with-submenu">
      <SubMenu title="Settings" items={settingsMenuItems} />
      <div className="section-main">
        <div className="section-content">{children}</div>
      </div>
    </div>
  );
}
