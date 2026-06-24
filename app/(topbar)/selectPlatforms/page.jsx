//app/selectPlatforms/page.jsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PageLoading from "@/app/components/PageLoading";
import "./select_platforms.css";

export default function selectPlatforms() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [platforms, setPlatforms] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
        });

        if (!res.ok) {
          window.location.href = "/login";
          return;
        }

        const data = await res.json();
        if (!data?.user) {
          window.location.href = "/login";
          return;
        }

        setUser(data.user);

        const platformsRes = await fetch("/api/platforms", {
          credentials: "include",
        });

        const platformsData = await platformsRes.json().catch(() => ({}));
        const list = platformsData?.platforms || [];
        setPlatforms(list);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleOpenChat = (platform) => {
    if (!platform?._id) return;

    setSelectedId(platform._id);
    localStorage.setItem("selectedPlatformId", String(platform._id));
    localStorage.setItem("selectedPlatformName", platform?.name || "");

    router.push(`/platforms/${platform._id}`);
  };

  function ChannelIcons({ channels }) {
    const types = Array.from(
      new Set(
        (channels || [])
          .map((x) => x?.type || x)
          .map((t) => String(t).toLowerCase())
          .filter(Boolean)
      )
    );

    return (
      <div className="tbl-ch-icons">
        {types.includes("line") && (
          <img className="ch-icon" src="/image/line_icon.png" alt="LINE" />
        )}

        {(types.includes("messenger") || types.includes("facebook")) && (
          <img
            className="ch-icon"
            src="/image/messenger_icon.png"
            alt="Messenger"
          />
        )}
      </div>
    );
  }

  if (loading) return <PageLoading/>;

  return (
    <div>
      <main className="select-none flex justify-center mt-15">
        <div className="w-190 px-4 py-8">
          <div className="text-[#000000] text-[44px] font-bold">
            My Account :{" "}
            <span className="text-[#2555C0]">{user?.role?.name}</span>
          </div>

          <div className="inputWrap">
            <span className="iconLeft" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="11.5"
                  cy="11.5"
                  r="9.5"
                  stroke="#6B7280"
                  strokeWidth="1.5"
                />
                <path
                  d="M18.5 18.5L22 22"
                  stroke="#6B7280"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            <input
              className="inputControl"
              type="search"
              placeholder="Search"
              autoComplete="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: "70%" }}>Platform</th>
                  <th style={{ width: "30%", textAlign: "center" }}>Channel</th>
                </tr>
              </thead>

              <tbody>
                {platforms
                  .filter((p) =>
                    (p?.name || "")
                      .toLowerCase()
                      .includes(search.trim().toLowerCase())
                  )
                  .map((p) => {
                    const active = String(selectedId) === String(p._id);

                    return (
                      <tr
                        key={p._id}
                        className={active ? "is-active" : ""}
                        onClick={() => setSelectedId(p._id)}
                        onDoubleClick={() => handleOpenChat(p)}
                        style={{ cursor: "pointer" }}
                      >
                        <td className="tbl-name">{p?.name}</td>
                        <td style={{ textAlign: "center" }}>
                          <ChannelIcons channels={user?.channels} />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}