"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

const AppShellContext = createContext(null);

export function AppShellProvider({ children }) {
  const [currentChannelName, setCurrentChannelNameState] = useState("");

  useEffect(() => {
    const savedName = localStorage.getItem("selectedPlatformName") || "";
    setCurrentChannelNameState(savedName);
  }, []);

  const setCurrentChannelName = (name) => {
    const safeName = name || "";
    setCurrentChannelNameState(safeName);

    if (safeName) {
      localStorage.setItem("selectedPlatformName", safeName);
    } else {
      localStorage.removeItem("selectedPlatformName");
    }
  };

  const value = useMemo(
    () => ({
      currentChannelName,
      setCurrentChannelName,
    }),
    [currentChannelName],
  );

  return (
    <AppShellContext.Provider value={value}>
      {children}
    </AppShellContext.Provider>
  );
}

export function useAppShell() {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell must be used inside AppShellProvider");
  }
  return ctx;
}
