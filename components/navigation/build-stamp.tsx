"use client";

import { useSyncExternalStore } from "react";
import "./build-stamp.css";

const subscribe = () => () => {};
const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverTimeZone = () => "UTC";

export function BuildStamp() {
  const timeZone = useSyncExternalStore(subscribe, deviceTimeZone, serverTimeZone);
  const timestamp = process.env.NEXT_PUBLIC_SETRA_BUILD_TIME;
  if (!timestamp) return null;

  const formatted = new Intl.DateTimeFormat("en-AU", {
    day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
    timeZoneName: "short",
    timeZone,
  }).format(new Date(timestamp));
  const commit = process.env.NEXT_PUBLIC_SETRA_BUILD_COMMIT;

  return (
    <p className="home-build-stamp">
      App updated <time dateTime={timestamp}>{formatted}</time>
      {commit && <> · {commit}</>}
    </p>
  );
}
