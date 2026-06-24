"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import TopBar from "@/app/components/topBar";
import { redirectToLogin } from "@/app/utils/sessionRedirect";

export default function TopbarOnlyLayout({ children }) {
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
    <div className="topbar-shell">
      <TopBar user={me} />
      <main className="topbar-shell-main">{children}</main>
    </div>
  );
}
