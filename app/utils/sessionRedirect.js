export const SESSION_REPLACED_REASON = "session_replaced";
export const SESSION_REPLACED_MESSAGE =
  "มีการเข้าสู่ระบบซ้อน กรุณาเข้าสู่ระบบใหม่";

export function getLoginPathForReason(reason) {
  return reason === SESSION_REPLACED_REASON
    ? `/login?reason=${SESSION_REPLACED_REASON}`
    : "/login";
}

export function redirectToLogin(router, reason = "") {
  if (reason === SESSION_REPLACED_REASON) {
    if (typeof window !== "undefined" && !window.__sessionReplacedHandled) {
      window.__sessionReplacedHandled = true;
      window.alert(SESSION_REPLACED_MESSAGE);
    }
  }

  router.replace(getLoginPathForReason(reason));
}
