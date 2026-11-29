"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CoachingService } from "@/lib/coaching/coaching-service";

export function MoreMenu({ isCoach, signedIn, onClose }: {
  isCoach: boolean;
  signedIn: boolean;
  onClose: () => void;
}) {
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    void new CoachingService().list().then((relationships) => {
      if (current) setPendingCount(relationships.filter(
        (item) => item.viewerRole === "client" && item.status === "pending",
      ).length);
    }).catch(() => {
      // My Coaching remains available if the invitation count cannot be loaded.
    });
    return () => { current = false; };
  }, [signedIn]);

  return (
    <div className="overlay high-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="sheet more-menu" role="dialog" aria-modal="true" aria-labelledby="more-menu-title">
        <div className="sheet-handle" />
        <div className="sheet-title">
          <h2 id="more-menu-title">More</h2>
          <button type="button" onClick={onClose} aria-label="Close More" data-dialog-initial-focus>×</button>
        </div>
        <nav aria-label="More destinations">
          {pendingCount > 0 && <Link href="/coaching#coaching-invitations" onClick={onClose}>Coaching invitations ({pendingCount})</Link>}
          {isCoach && <Link href="/coaching#coach-portal" onClick={onClose}>Coach Portal</Link>}
          <Link href="/coaching#my-coaching" onClick={onClose}>My Coaching</Link>
          <Link href="/premium" onClick={onClose}>Setra Plus</Link>
          <Link href="/friends" onClick={onClose}>Friends</Link>
          {!isCoach && <Link href="/coaching/apply" onClick={onClose}>Apply to coach</Link>}
        </nav>
      </section>
    </div>
  );
}
