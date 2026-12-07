"use client";

import { useEffect } from "react";
import { captureInflow } from "@/lib/inflow";

// 어느 페이지로 처음 들어오든 유입 경로(utm/fbclid/referrer)를 쿠키에 1회 저장한다.
export function InflowCapture() {
  useEffect(() => {
    captureInflow();
  }, []);
  return null;
}
