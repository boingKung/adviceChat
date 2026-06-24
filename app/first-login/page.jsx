//app/first-login/page.jsx
import { Suspense } from "react";
import FirstLoginClient from "./FirstLoginClient";
import "./first_login.css";

export default function FirstLoginPage() {
  return (
    <Suspense fallback={null}>
      <FirstLoginClient />
    </Suspense>
  );
}