"use client";

import { useMemo } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { NotificationCentre } from "@/components/notifications/notification-centre";
import { NotificationService } from "@/lib/notifications/notification-service";

export default function NotificationsPage() {
  const { user } = useAuth();
  const accountId = user?.id;
  const service = useMemo(() => accountId ? new NotificationService() : null, [accountId]);
  return <NotificationCentre key={accountId ?? "guest"} accountId={accountId} service={service} />;
}
