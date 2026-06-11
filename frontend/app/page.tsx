"use client";

import { useEffect, useState } from "react";
import { AuthPanel } from "@/components/AuthPanel";
import { Dashboard } from "@/components/Dashboard";
import { getToken } from "@/lib/api";

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setAuthenticated(Boolean(getToken()));
    setReady(true);
  }, []);

  if (!ready) return null;
  return authenticated ? (
    <Dashboard onLogout={() => setAuthenticated(false)} />
  ) : (
    <AuthPanel onAuthenticated={() => setAuthenticated(true)} />
  );
}
