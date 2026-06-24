"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function normalizePath(path = "") {
  if (!path || path === "/") return "/";
  return path.replace(/\/+$/, "");
}

export default function SubMenu({ title = "", items = []}) {
  const pathname = normalizePath(usePathname());

  return (
    <aside className="app-submenu">
      <div className="app-submenu-title">{title}</div>

      <nav className="app-submenu-nav">
        {items.map((item, index) => {
          const itemPath = normalizePath(item.url);
          const isActive = pathname === itemPath;
          const isDisabled = item.disabled;

          return (
            <Link
              key={`${item.url}-${index}`}
              href={isDisabled ? "#" : item.url}
              onClick={(e) => {
                if (isDisabled) e.preventDefault();
              }}
              aria-disabled={isDisabled}
              className={`app-submenu-link ${isActive ? "active" : ""} ${isDisabled ? "disabled" : ""}`}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}