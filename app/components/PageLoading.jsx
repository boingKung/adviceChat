"use client";
import "@/app/css/components.css";
export default function PageLoading() {
  return (
    <div className="page-loading-overlay">
      <div className="page-loading-dots" aria-label="Loading">
        <span className="page-loading-dot" />
        <span className="page-loading-dot" />
        <span className="page-loading-dot" />
      </div>
    </div>
  );
}