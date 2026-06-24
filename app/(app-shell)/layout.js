//app/(app-shell)/layout.js
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import TopBar from "@/app/components/topBar";
import LeftMenu from "@/app/components/leftMenu";
import { AppShellProvider, useAppShell } from "@/app/context/AppShellContext";
import { redirectToLogin } from "@/app/utils/sessionRedirect";
import "@/app/css/components.css";

function AppShellInner({ children, me }) {
  const { currentChannelName } = useAppShell();

  return (
    <div className="app-shell">
      <TopBar user={me} currentChannelName={currentChannelName} />
      <LeftMenu />
      <main className="app-shell-main">{children}</main>
    </div>
  );
}

export default function AppShellLayout({ children }) {
  const router = useRouter();
  const [me, setMe] = useState(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401 || !data?.user) {
          redirectToLogin(router, data?.reason);
          return;
        }

        if (!cancelled) {
          setMe(data.user);
        }
      } catch (err) {
        console.error(err);
        redirectToLogin(router);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    const socket = io({
      withCredentials: true,
      transports: ["websocket"],
    });

    socket.on("auth:error", ({ reason } = {}) => {
      if (reason === "session_replaced") {
        redirectToLogin(router, reason);
      }
    });

    socket.on("session:replaced", ({ reason } = {}) => {
      redirectToLogin(router, reason || "session_replaced");
    });

    return () => {
      socket.disconnect();
    };
  }, [router]);

  return (
    <AppShellProvider>
      <AppShellInner me={me}>{children}</AppShellInner>
    </AppShellProvider>
  );
}
