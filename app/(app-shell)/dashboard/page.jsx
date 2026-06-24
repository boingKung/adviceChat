"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PageLoading from "@/app/components/PageLoading";
import "./status_dashboard.css";

function StatusDot({ state }) {
  return <span className={`status-dashboard-dot ${state || "warning"}`} />;
}

function StatusBadge({ state, label }) {
  return (
    <span className={`status-dashboard-badge ${state || "warning"}`}>
      <StatusDot state={state} />
      {label || state || "unknown"}
    </span>
  );
}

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

function formatLatency(value) {
  if (typeof value !== "number") return "-";
  return `${value} ms`;
}

function getOverallState(data) {
  if (!data) return "warning";
  if (data.database?.state === "error") return "error";

  const channels = Array.isArray(data.channels) ? data.channels : [];
  if (!channels.length) return "warning";

  const hasError = channels.some(
    (item) => item.inbound?.state === "error" || item.outbound?.state === "error",
  );
  if (hasError) return "error";

  const hasWarning =
    data.app?.state === "warning" ||
    channels.some(
      (item) =>
        item.inbound?.state === "warning" || item.outbound?.state === "warning",
    );

  return hasWarning ? "warning" : "ok";
}

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value || "");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className="status-dashboard-icon-button"
      onClick={handleCopy}
      title={copied ? "Copied" : "Copy"}
      aria-label={copied ? "Copied" : "Copy"}
    >
      {copied ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}

function Metric({ label, value, state }) {
  return (
    <div className="status-dashboard-metric">
      <div className="status-dashboard-metric-label">{label}</div>
      <div className="status-dashboard-metric-value">
        {state ? <StatusDot state={state} /> : null}
        {value}
      </div>
    </div>
  );
}

function KeyValue({ label, value }) {
  return (
    <div className="status-dashboard-kv">
      <span>{label}</span>
      <strong>{value || "-"}</strong>
    </div>
  );
}

function CredentialList({ credentials }) {
  const entries = Object.entries(credentials || {});

  return (
    <div className="status-dashboard-credentials">
      {entries.map(([key, ready]) => (
        <span
          key={key}
          className={`status-dashboard-credential ${ready ? "ok" : "error"}`}
        >
          <StatusDot state={ready ? "ok" : "error"} />
          {key}
        </span>
      ))}
    </div>
  );
}

function ChannelRow({ item }) {
  const messages = item.messages || {};

  return (
    <article className="status-dashboard-channel">
      <div className="status-dashboard-channel-head">
        <div className="status-dashboard-channel-title">
          <span className={`status-dashboard-provider ${item.type}`}>
            {item.type}
          </span>
          <div>
            <h3>{item.name}</h3>
            <p>{item.platform?.name || "-"}</p>
          </div>
        </div>
        <StatusBadge
          state={
            item.inbound?.state === "ok" && item.outbound?.state === "ok"
              ? "ok"
              : item.inbound?.state === "error" || item.outbound?.state === "error"
                ? "error"
                : "warning"
          }
          label={
            item.inbound?.state === "ok" && item.outbound?.state === "ok"
              ? "Healthy"
              : "Check"
          }
        />
      </div>

      <CredentialList credentials={item.credentials} />

      <div className="status-dashboard-message-strip">
        <div>
          <span>In 1h</span>
          <strong>{messages.inbound1h || 0}</strong>
        </div>
        <div>
          <span>Out 1h</span>
          <strong>{messages.outbound1h || 0}</strong>
        </div>
        <div>
          <span>In 24h</span>
          <strong>{messages.inbound24h || 0}</strong>
        </div>
        <div>
          <span>Out 24h</span>
          <strong>{messages.outbound24h || 0}</strong>
        </div>
        <div className="wide">
          <span>Latest message</span>
          <strong>
            {messages.latestAny?.direction
              ? `${messages.latestAny.direction.toUpperCase()} - ${formatDate(
                  messages.latestAny.sentAt,
                )}`
              : "-"}
          </strong>
        </div>
      </div>

      <div className="status-dashboard-channel-grid">
        <section className="status-dashboard-check">
          <div className="status-dashboard-check-head">
            <h4>Inbound webhook</h4>
            <StatusBadge state={item.inbound?.state} label={item.inbound?.label} />
          </div>
          <div className="status-dashboard-url-row">
            <span>{item.inbound?.webhookUrl}</span>
            <CopyButton value={item.inbound?.webhookUrl} />
          </div>
          <KeyValue label="Method" value={item.inbound?.method} />
          <KeyValue
            label="Headers"
            value={(item.inbound?.requiredHeaders || []).join(", ") || "-"}
          />
          <KeyValue
            label="Last inbound"
            value={formatDate(item.inbound?.lastInbound?.sentAt)}
          />
          <p className="status-dashboard-note">{item.inbound?.message}</p>
        </section>

        <section className="status-dashboard-check">
          <div className="status-dashboard-check-head">
            <h4>Outbound send</h4>
            <StatusBadge
              state={item.outbound?.state}
              label={item.outbound?.label}
            />
          </div>
          <KeyValue
            label="Provider status"
            value={
              item.outbound?.providerStatus
                ? String(item.outbound.providerStatus)
                : "-"
            }
          />
          <KeyValue label="Latency" value={formatLatency(item.outbound?.latencyMs)} />
          <KeyValue
            label="Last outbound"
            value={formatDate(item.outbound?.lastOutbound?.sentAt)}
          />
          <p className="status-dashboard-note">{item.outbound?.message}</p>
        </section>
      </div>
    </article>
  );
}

export default function StatusDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const fetchStatus = useCallback(
    async ({ background = false } = {}) => {
      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const res = await fetch("/api/status/dashboard", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (res.status === 401) {
          router.replace("/login");
          return;
        }

        if (!res.ok) {
          throw new Error(payload?.error || "Load status failed");
        }

        setData(payload);
      } catch (err) {
        setError(err?.message || "Load status failed");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const overallState = useMemo(() => getOverallState(data), [data]);

  if (loading) {
    return <PageLoading label="Loading status..." />;
  }

  return (
    <div className="status-dashboard-page">
      <header className="status-dashboard-header">
        <div>
          <h1>System Status</h1>
          <p>Database, webhook inbound, outbound provider, and socket health</p>
        </div>
        <div className="status-dashboard-header-actions">
          <StatusBadge
            state={overallState}
            label={
              overallState === "ok"
                ? "All good"
                : overallState === "error"
                  ? "Needs attention"
                  : "Partial"
            }
          />
          <button
            type="button"
            className="status-dashboard-refresh"
            onClick={() => fetchStatus({ background: true })}
            disabled={refreshing}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.34-5.66" />
              <path d="M20 4v6h-6" />
            </svg>
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
          <button
            type="button"
            className="status-dashboard-refresh"
            onClick={() => router.push("/dashboard/data")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
            Database
          </button>
          <button
            type="button"
            className="status-dashboard-refresh"
            onClick={() => router.push("/dashboard/debug")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 9h8" />
              <path d="M8 13h6" />
              <path d="M4 5h16v12H7l-3 3V5Z" />
            </svg>
            Debug
          </button>
        </div>
      </header>

      {error ? <div className="status-dashboard-error">{error}</div> : null}

      <section className="status-dashboard-summary">
        <Metric
          label="Database"
          value={data?.database?.connected ? "Connected" : "Disconnected"}
          state={data?.database?.state}
        />
        <Metric
          label="Channels"
          value={String(data?.summary?.channels || 0)}
          state={(data?.summary?.channels || 0) > 0 ? "ok" : "warning"}
        />
        <Metric
          label="Inbound OK"
          value={`${data?.summary?.inboundOk || 0}/${data?.summary?.channels || 0}`}
          state={
            data?.summary?.inboundOk === data?.summary?.channels ? "ok" : "warning"
          }
        />
        <Metric
          label="Outbound OK"
          value={`${data?.summary?.outboundOk || 0}/${data?.summary?.channels || 0}`}
          state={
            data?.summary?.outboundOk === data?.summary?.channels
              ? "ok"
              : "warning"
          }
        />
      </section>

      <section className="status-dashboard-message-monitor">
        <div className="status-dashboard-section-head">
          <h2>Message Monitor</h2>
          <span>Accepted messages from database</span>
        </div>
        <div className="status-dashboard-message-grid">
          <Metric
            label="Inbound 1h"
            value={String(data?.summary?.inboundMessages1h || 0)}
            state="ok"
          />
          <Metric
            label="Outbound 1h"
            value={String(data?.summary?.outboundMessages1h || 0)}
            state="ok"
          />
          <Metric
            label="Inbound 24h"
            value={String(data?.summary?.inboundMessages24h || 0)}
            state="ok"
          />
          <Metric
            label="Outbound 24h"
            value={String(data?.summary?.outboundMessages24h || 0)}
            state="ok"
          />
        </div>
      </section>

      <section className="status-dashboard-system">
        <div className="status-dashboard-system-block">
          <div className="status-dashboard-section-head">
            <h2>Database</h2>
            <StatusBadge
              state={data?.database?.state}
              label={data?.database?.connected ? "Connected" : "Disconnected"}
            />
          </div>
          <div className="status-dashboard-system-grid">
            <KeyValue label="Host" value={data?.database?.host} />
            <KeyValue label="Database" value={data?.database?.dbName} />
            <KeyValue label="Ready state" value={String(data?.database?.readyState ?? "-")} />
            <KeyValue label="Latency" value={formatLatency(data?.database?.latencyMs)} />
          </div>
          <div className="status-dashboard-uri">
            {data?.database?.diagnostics?.selectedUri?.maskedUri || "-"}
          </div>
        </div>

        <div className="status-dashboard-system-block">
          <div className="status-dashboard-section-head">
            <h2>Application</h2>
            <StatusBadge
              state={data?.app?.state}
              label={data?.app?.socketServer ? "Socket ready" : "Socket not ready"}
            />
          </div>
          <div className="status-dashboard-system-grid">
            <KeyValue label="Environment" value={data?.app?.nodeEnv} />
            <KeyValue label="Socket clients" value={String(data?.app?.socketClients || 0)} />
            <KeyValue label="Base URL" value={data?.baseUrl} />
            <KeyValue label="Generated" value={formatDate(data?.generatedAt)} />
          </div>
        </div>
      </section>

      <section className="status-dashboard-channels">
        <div className="status-dashboard-section-head">
          <h2>Webhook Channels</h2>
          <span>{data?.channels?.length || 0} channels</span>
        </div>

        {data?.channels?.length ? (
          <div className="status-dashboard-channel-list">
            {data.channels.map((item) => (
              <ChannelRow key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="status-dashboard-empty">No active channels found.</div>
        )}
      </section>
    </div>
  );
}
