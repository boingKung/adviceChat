"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import PageLoading from "@/app/components/PageLoading";
import { redirectToLogin } from "@/app/utils/sessionRedirect";
import "../status_dashboard.css";
import "./status_data.css";

const initialFilters = {
  platformId: "all",
  channelId: "all",
  userId: "all",
  direction: "all",
};

function formatDate(value) {
  if (!value) return "-";

  try {
    return new Intl.DateTimeFormat("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return "-";
  }
}

function buildQuery(filters, cursorEnd = "") {
  const params = new URLSearchParams();
  params.set("limit", "300");

  for (const [key, value] of Object.entries(filters)) {
    if (value && value !== "all") params.set(key, value);
  }

  if (cursorEnd) params.set("cursorEnd", cursorEnd);

  return params.toString();
}

function DirectionBadge({ direction }) {
  return (
    <span className={`status-data-direction ${direction || "system"}`}>
      {direction || "-"}
    </span>
  );
}

function getSender(row) {
  if (row.senderUser?.name) return row.senderUser.name;
  if (row.senderUser?.email) return row.senderUser.email;
  if (row.senderType === "customer") return "Customer";
  return row.senderType || "-";
}

export default function DashboardDataPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [realtimeRefreshing, setRealtimeRefreshing] = useState(false);
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [options, setOptions] = useState({
    platforms: [],
    channels: [],
    users: [],
  });
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalMatching: 0,
    loadedCount: 0,
    windowCount: 0,
    windows: [],
    hasOlder: false,
    nextCursorEnd: "",
  });
  const [error, setError] = useState("");
  const appliedFiltersRef = useRef(initialFilters);
  const realtimeTimerRef = useRef(null);

  const filteredChannels = useMemo(() => {
    const channels = Array.isArray(options.channels) ? options.channels : [];
    if (filters.platformId === "all") return channels;
    return channels.filter((item) => item.platformId === filters.platformId);
  }, [filters.platformId, options.channels]);
  const realtimePlatformKey = useMemo(
    () => (options.platforms || []).map((item) => item.id).filter(Boolean).join(","),
    [options.platforms],
  );

  const fetchData = useCallback(
    async ({
      append = false,
      cursorEnd = "",
      nextFilters = initialFilters,
      realtime = false,
    } = {}) => {
      if (append) {
        setLoadingOlder(true);
      } else if (realtime) {
        setRealtimeRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const res = await fetch(`/api/status/data?${buildQuery(nextFilters, cursorEnd)}`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (res.status === 401) {
          redirectToLogin(router, payload?.reason);
          return;
        }

        if (!res.ok) {
          throw new Error(payload?.error || "Load data failed");
        }

        setOptions(payload.options || { platforms: [], channels: [], users: [] });
        setRows((prev) => {
          if (realtime) {
            const latestRows = payload.rows || [];
            const latestIds = new Set(latestRows.map((row) => row.id));
            return [...latestRows, ...prev.filter((row) => !latestIds.has(row.id))];
          }

          if (!append) return payload.rows || [];

          const seen = new Set(prev.map((row) => row.id));
          const nextRows = (payload.rows || []).filter((row) => !seen.has(row.id));
          return [...prev, ...nextRows];
        });
        setSummary((prev) => ({
          totalMatching: Number(payload.totalMatching || 0),
          loadedCount: realtime
            ? prev.loadedCount
            : append
            ? prev.loadedCount + Number(payload.returnedCount || 0)
            : Number(payload.returnedCount || 0),
          windowCount: Number(payload.windowCount || 0),
          windows: realtime
            ? prev.windows.length
              ? prev.windows
              : [payload.window].filter(Boolean)
            : append
            ? [...prev.windows, payload.window].filter(Boolean)
            : [payload.window].filter(Boolean),
          hasOlder: Boolean(payload.hasOlder),
          nextCursorEnd: payload.nextCursorEnd || "",
        }));
      } catch (err) {
        setError(err?.message || "Load data failed");
      } finally {
        setLoading(false);
        setLoadingOlder(false);
        setRealtimeRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    fetchData({ nextFilters: initialFilters });
  }, [fetchData]);

  useEffect(() => {
    appliedFiltersRef.current = appliedFilters;
  }, [appliedFilters]);

  useEffect(() => {
    const platformIds = realtimePlatformKey ? realtimePlatformKey.split(",") : [];
    if (!platformIds.length) return undefined;

    const socket = io({
      path: "/socket.io",
      transports: ["websocket"],
      withCredentials: true,
    });

    const refreshLatestWindow = () => {
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
      }

      realtimeTimerRef.current = window.setTimeout(() => {
        fetchData({
          realtime: true,
          nextFilters: appliedFiltersRef.current,
        });
      }, 1000);
    };

    socket.on("connect", () => {
      for (const platformId of platformIds) {
        socket.emit("join:platform", { platformId });
      }
    });

    socket.on("platform:conversation:summary:update", refreshLatestWindow);
    socket.on("auth:error", ({ reason } = {}) => {
      redirectToLogin(router, reason);
    });

    socket.on("session:replaced", ({ reason } = {}) => {
      redirectToLogin(router, reason || "session_replaced");
    });

    return () => {
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
        realtimeTimerRef.current = null;
      }
      socket.disconnect();
    };
  }, [fetchData, realtimePlatformKey, router]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "platformId" ? { channelId: "all" } : {}),
    }));
  };

  const applyFilters = () => {
    setAppliedFilters(filters);
    fetchData({ nextFilters: filters });
  };

  const resetFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    fetchData({ nextFilters: initialFilters });
  };

  if (loading) {
    return <PageLoading label="Loading database data..." />;
  }

  return (
    <div className="status-data-page">
      <header className="status-dashboard-header">
        <div>
          <h1>Database Data</h1>
          <p>Message records by platform, channel, user, and 3-day windows</p>
        </div>
        <div className="status-dashboard-header-actions">
          <button
            type="button"
            className="status-dashboard-refresh"
            onClick={() => router.push("/dashboard")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
            Status
          </button>
        </div>
      </header>

      {error ? <div className="status-dashboard-error">{error}</div> : null}

      <section className="status-data-filters">
        <label>
          <span>Platform</span>
          <select
            value={filters.platformId}
            onChange={(event) => handleFilterChange("platformId", event.target.value)}
          >
            <option value="all">All platforms</option>
            {options.platforms.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || item.id}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Channel</span>
          <select
            value={filters.channelId}
            onChange={(event) => handleFilterChange("channelId", event.target.value)}
          >
            <option value="all">All channels</option>
            {filteredChannels.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || item.type} ({item.type})
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>User</span>
          <select
            value={filters.userId}
            onChange={(event) => handleFilterChange("userId", event.target.value)}
          >
            <option value="all">All users</option>
            {options.users.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || item.email || item.id}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Direction</span>
          <select
            value={filters.direction}
            onChange={(event) => handleFilterChange("direction", event.target.value)}
          >
            <option value="all">All directions</option>
            <option value="in">Inbound</option>
            <option value="out">Outbound</option>
            <option value="system">System</option>
          </select>
        </label>

        <div className="status-data-filter-actions">
          <button type="button" className="status-data-primary" onClick={applyFilters}>
            Apply
          </button>
          <button type="button" className="status-data-secondary" onClick={resetFilters}>
            Reset
          </button>
        </div>
      </section>

      <section className="status-dashboard-summary">
        <div className="status-dashboard-metric">
          <div className="status-dashboard-metric-label">Total matching</div>
          <div className="status-dashboard-metric-value">{summary.totalMatching}</div>
        </div>
        <div className="status-dashboard-metric">
          <div className="status-dashboard-metric-label">Loaded rows</div>
          <div className="status-dashboard-metric-value">{rows.length}</div>
        </div>
        <div className="status-dashboard-metric">
          <div className="status-dashboard-metric-label">Current window</div>
          <div className="status-dashboard-metric-value">{summary.windowCount}</div>
        </div>
        <div className="status-dashboard-metric">
          <div className="status-dashboard-metric-label">Window range</div>
          <div className="status-data-window-text">
            {summary.windows.length
              ? `${formatDate(summary.windows[summary.windows.length - 1]?.start)} - ${formatDate(
                  summary.windows[0]?.end,
                )}`
              : "-"}
          </div>
        </div>
      </section>

      <section className="status-data-table-card">
        <div className="status-dashboard-section-head">
          <h2>Messages</h2>
          <span>Newest first</span>
          {realtimeRefreshing ? <span>Realtime refresh</span> : null}
        </div>

        <div className="status-data-table-wrap">
          <table className="status-data-table">
            <thead>
              <tr>
                <th>Sent at</th>
                <th>Direction</th>
                <th>Platform</th>
                <th>Channel</th>
                <th>User</th>
                <th>Type</th>
                <th>Message</th>
                <th>External ID</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDate(row.sentAt)}</td>
                    <td>
                      <DirectionBadge direction={row.direction} />
                    </td>
                    <td>{row.platform?.name || "-"}</td>
                    <td>
                      {row.channel?.name || "-"}
                      <span className="status-data-muted"> {row.channel?.type || ""}</span>
                    </td>
                    <td>{getSender(row)}</td>
                    <td>{row.messageType || "-"}</td>
                    <td className="status-data-message-cell" title={row.text || row.mediaUrl}>
                      {row.text || row.mediaUrl || "-"}
                    </td>
                    <td className="status-data-id-cell">{row.externalMessageId || "-"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="status-data-empty">
                    No message records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="status-data-load-row">
          <button
            type="button"
            className="status-data-primary"
            onClick={() =>
              fetchData({
                append: true,
                cursorEnd: summary.nextCursorEnd,
                nextFilters: appliedFilters,
              })
            }
            disabled={!summary.hasOlder || loadingOlder}
          >
            {loadingOlder ? "Loading" : "Load previous 3 days"}
          </button>
        </div>
      </section>
    </div>
  );
}
