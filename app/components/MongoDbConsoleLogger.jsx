"use client";

import { useEffect } from "react";

export default function MongoDbConsoleLogger() {
  useEffect(() => {
    fetch("/api/debug/mongodb-status", {
      cache: "no-store",
    })
      .then(async (response) => {
        const data = await response.json().catch(() => null);

        if (!response.ok) {
          console.error("[MongoDB][Browser] Connection failed", data);
          return;
        }

        console.log("[MongoDB][Browser] Connection status", data);
      })
      .catch((error) => {
        console.error("[MongoDB][Browser] Status check failed", {
          message: error.message,
          name: error.name,
        });
      });
  }, []);

  return null;
}
