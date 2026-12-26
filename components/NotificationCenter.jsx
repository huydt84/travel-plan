"use client";
import navigationStyles from "../src/styles/navigation.module.css";

import styles from "./NotificationCenter.module.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionIcon } from "./Icons";
import { NotificationPanel } from "./on-demand-dialogs";
import { useLocale } from "./LocaleProvider";

const PANEL_ID = "viewer-notification-panel";
const NOTIFICATION_NAVIGATION_EVENT = "travel-plan:notification-navigation";

export default function NotificationCenter() {
  const router = useRouter();
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");
  const [panelPosition, setPanelPosition] = useState({ top: 0, right: 0 });
  const triggerRef = useRef(null);
  const restoreFocusRef = useRef(true);
  const passiveRefreshRef = useRef(() => {});

  const loadNotifications = useCallback(
    async ({ cursor = null, append = false, quiet = false, signal } = {}) => {
      if (!quiet) append ? setLoadingMore(true) : setLoading(true);
      try {
        const query = new URLSearchParams({ limit: "30" });
        if (cursor) query.set("cursor", cursor);
        const response = await fetch(`/api/notifications?${query}`, {
          cache: "no-store",
          signal,
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(result.error || t("notifications.loadError"));
        setNotifications((current) =>
          append
            ? [
                ...current,
                ...result.notifications.filter(
                  (item) =>
                    !current.some((existing) => existing.id === item.id),
                ),
              ]
            : result.notifications,
        );
        setUnreadCount(result.unreadCount);
        setNextCursor(result.nextCursor);
        setError("");
      } catch (loadError) {
        if (signal?.aborted) return;
        if (!quiet) setError(loadError.message);
      } finally {
        if (!quiet) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [t],
  );

  useEffect(() => {
    let active = true, inFlight = false, hasLoaded = false;
    const controller = new AbortController();
    const canRefresh = () => document.visibilityState === "visible" && navigator.onLine !== false;
    const refresh = async (quiet = true) => {
      if (!active || !canRefresh() || inFlight) return;
      inFlight = true;
      try { await loadNotifications({ quiet, signal: controller.signal }); }
      finally {
        inFlight = false;
        if (active) hasLoaded = true;
      }
    };
    const refreshLatest = () => { void refresh(hasLoaded); };
    const refreshWhenVisible = () => { if (canRefresh()) refreshLatest(); };
    passiveRefreshRef.current = refreshLatest;
    const initialLoad = window.setTimeout(() => { void refresh(false); }, 0);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshLatest);
    window.addEventListener("online", refreshLatest);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(initialLoad);
      passiveRefreshRef.current = () => {};
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshLatest);
      window.removeEventListener("online", refreshLatest);
    };
  }, [loadNotifications]);

  const syncPanelPosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPanelPosition({
      top: Math.round(rect.bottom + 7),
      right: Math.max(10, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    syncPanelPosition();
    const handleResize = () => syncPanelPosition();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open, syncPanelPosition]);

  const closePanel = () => setOpen(false);

  const openNotification = (notification) => {
    restoreFocusRef.current = false;
    if (!notification.readAt) {
      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, readAt } : item,
        ),
      );
      setUnreadCount((current) => Math.max(0, current - 1));
      fetch(`/api/notifications/${notification.id}`, { method: "PATCH" }).catch(
        () => {},
      );
    }
    setOpen(false);
    router.push(notification.targetUrl, { scroll: false });
    window.requestAnimationFrame(() => {
      window.dispatchEvent(
        new CustomEvent(NOTIFICATION_NAVIGATION_EVENT, {
          detail: { targetUrl: notification.targetUrl },
        }),
      );
    });
  };

  const markAllRead = async () => {
    const previous = notifications;
    const previousCount = unreadCount;
    const readAt = new Date().toISOString();
    setMarkingAll(true);
    setNotifications((current) =>
      current.map((item) => (item.readAt ? item : { ...item, readAt })),
    );
    setUnreadCount(0);
    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.error || t("notifications.markError"));
      setError("");
    } catch (markError) {
      setNotifications(previous);
      setUnreadCount(previousCount);
      setError(t("trackerExtra.retry", { error: markError.message }));
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadLabel = useMemo(
    () =>
      unreadCount === 1
      ? t("notifications.unreadOne")
        : t("notifications.unreadMany", { count: unreadCount }),
    [t, unreadCount],
  );

  return (
    <div className={styles["notification-center"]}>
      <button
        className={`${navigationStyles["admin-link"]} ${styles["notification-trigger"]}`}
        type="button"
        ref={triggerRef}
        aria-expanded={open}
        aria-controls={PANEL_ID}
        aria-label={
          unreadCount ? t("notifications.openWithCount", { label: unreadLabel }) : t("notifications.open")
        }
        onClick={() => {
          restoreFocusRef.current = true;
          if (!open && !error) passiveRefreshRef.current();
          setOpen((current) => !current);
        }}
      >
        <ActionIcon name="bell" />
        {unreadCount > 0 && (
          <span className={styles["notification-badge"]} aria-hidden="true">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <NotificationPanel
          panelId={PANEL_ID}
          position={panelPosition}
          notifications={notifications}
          unreadCount={unreadCount}
          unreadLabel={unreadLabel}
          loading={loading}
          loadingMore={loadingMore}
          markingAll={markingAll}
          hasMore={Boolean(nextCursor)}
          error={error}
          restoreFocusRef={restoreFocusRef}
          onClose={closePanel}
          onOpen={openNotification}
          onMarkAllRead={markAllRead}
          onReload={() => loadNotifications()}
          onLoadMore={() => loadNotifications({ cursor: nextCursor, append: true })}
        />
      )}
    </div>
  );
}
