"use client";

import { useRef } from "react";
import { ActionIcon } from "./Icons";
import MetaList from "./ui/MetaList";
import { useLocale } from "./LocaleProvider";
import Dialog, { DialogTitle } from "./ui/Dialog";
import Footer from "./ui/Footer";
import styles from "./NotificationCenter.module.css";

const relativeTime = (value, locale) => {
  const milliseconds = new Date(value).getTime() - Date.now();
  const absolute = Math.abs(milliseconds);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (absolute < 60_000) return locale === "en-US" ? "just now" : locale === "ja-JP" ? "たった今" : "vừa xong";
  if (absolute < 3_600_000)
    return formatter.format(Math.round(milliseconds / 60_000), "minute");
  if (absolute < 86_400_000)
    return formatter.format(Math.round(milliseconds / 3_600_000), "hour");
  if (absolute < 604_800_000)
    return formatter.format(Math.round(milliseconds / 86_400_000), "day");
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
};

const notificationCopy = (notification, t) => {
  if (notification.type === "assistant_handoff_created") {
    return {
      title: t("notifications.handoffCreated", { actor: notification.actor.name }),
      detail: notification.handoff.message,
    };
  }
  if (notification.type === "trip_request_fulfilled") {
    return {
      title: t("notifications.tripReady"),
      detail: t("notifications.tripLinked", { actor: notification.actor.name, trip: notification.trip.title }),
    };
  }
  if (notification.type === "trip_member_added") return { title: t("notifications.memberAdded"), detail: t("notifications.memberAddedDetail", { actor: notification.actor.name }) };
  if (notification.type === "trip_member_removed") return { title: t("notifications.memberRemoved"), detail: t("notifications.memberRemovedDetail", { actor: notification.actor.name }) };
  if (notification.type === "trip_leader_received") return { title: t("notifications.leaderReceived"), detail: t("notifications.leaderReceivedDetail", { actor: notification.actor.name }) };
  if (notification.type === "contribution_visibility_changed") {
    return {
      title: notification.contribution.hidden
        ? t("notifications.contentHidden")
        : t("notifications.contentShown"),
      detail: t("notifications.visibilityChanged", { actor: notification.actor.name }),
    };
  }
  if (notification.type === "contribution_status_changed") {
    return {
      title: t("notifications.contributionStatus", { status: t({
        open: "notifications.reopened",
        accepted: "notifications.accepted",
        resolved: "notifications.resolved",
        rejected: "notifications.rejected",
      }[notification.contribution.status] || "notifications.updated") }),
      detail: t("notifications.statusChanged", { actor: notification.actor.name }),
    };
  }
  const action =
    notification.contribution.kind === "comment"
      ? t("notifications.commented")
      : t("notifications.suggested");
  return {
    title: `${notification.actor.name} ${action}`,
    detail: notification.contribution.body,
  };
};

export default function NotificationPanel({
  panelId,
  position,
  notifications,
  unreadCount,
  unreadLabel,
  loading,
  loadingMore,
  markingAll,
  hasMore,
  error,
  restoreFocusRef,
  onClose,
  onOpen,
  onMarkAllRead,
  onReload,
  onLoadMore,
}) {
  const { t, intlLocale } = useLocale();
  const headingRef = useRef(null);

  return (
    <Dialog
      onClose={onClose}
      initialFocusRef={headingRef}
      restoreFocusRef={restoreFocusRef}
      overlayClassName={`${styles["notification-layer"]} ${styles["notification-backdrop"]}`}
    >
      <section
        className={styles["notification-panel"]}
        id={panelId}
        style={{
          "--notification-panel-top": `${position.top}px`,
          "--notification-panel-right": `${position.right}px`,
        }}
      >
        <header className={styles["notification-panel-head"]}>
          <div>
            <DialogTitle asChild>
              <h2 tabIndex="-1" ref={headingRef}>
                {t("notifications.title")}
              </h2>
            </DialogTitle>
            <p>
              {unreadCount
                ? unreadLabel
                : t("notifications.allCaughtUp")}
            </p>
          </div>
          <button type="button" aria-label={t("common.close")} onClick={onClose}>
            <ActionIcon name="close" />
          </button>
        </header>

        <div className={styles["notification-panel-tools"]}>
          <span>{t("notifications.forYou")}</span>
          <button
            type="button"
            disabled={!unreadCount || markingAll}
            aria-busy={markingAll}
            onClick={onMarkAllRead}
          >
            {markingAll ? t("notifications.marking") : t("notifications.markAllRead")}
          </button>
        </div>

        <div
          className={styles["notification-panel-body"]}
          aria-live="polite"
        >
          {loading && !notifications.length && <NotificationSkeleton />}
          {error && !notifications.length && (
            <div
              className={`${styles["notification-state"]} is-error`}
              role="alert"
            >
              <strong>{t("notifications.feedUnavailable")}</strong>
              <p>{error}</p>
              <button type="button" onClick={onReload}>
                {t("common.retry")}
              </button>
            </div>
          )}
          {!loading && !error && !notifications.length && (
            <div className={`${styles["notification-state"]} is-empty`}>
              <span
                className={styles["notification-empty-node"]}
                aria-hidden="true"
              />
              <strong>{t("notifications.emptyFeed")}</strong>
              <p>{t("notifications.emptyDescription")}</p>
            </div>
          )}
          {notifications.length > 0 && (
            <ul className={styles["notification-list"]}>
              {notifications.map((notification) => {
                const copy = notificationCopy(notification, t);
                const target = notification.handoff
                  ? notification.handoff.title
                  : notification.request
                  ? notification.request.places.join(", ")
                  : notification.membership
                  ? t("visibility.members")
                  : notification.contribution.activityTitle ||
                    t("notifications.wholeTrip");
                const area = notification.handoff
                  ? t("notifications.handoffArea")
                  : notification.trip.title;
                return (
                  <li
                    className={
                      notification.readAt ? "is-read" : "is-unread"
                    }
                    key={notification.id}
                  >
                    <button
                      type="button"
                      onClick={() => onOpen(notification)}
                    >
                      <span
                        className={styles["notification-route-node"]}
                        aria-hidden="true"
                      />
                      <span className={styles["notification-item-copy"]}>
                        <span className={styles["notification-item-meta"]}>
                          <strong>
                            {notification.readAt ? t("notifications.read") : t("notifications.unread")}
                          </strong>
                          <time dateTime={notification.createdAt}>
                            {relativeTime(notification.createdAt, intlLocale)}
                          </time>
                        </span>
                        <b>{copy.title}</b>
                        <span
                          className={styles["notification-item-detail"]}
                        >
                          {copy.detail}
                        </span>
                        <small>
                          <MetaList>{area}{target}</MetaList>
                        </small>
                      </span>
                      <ActionIcon name="right" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {error && notifications.length > 0 && (
            <p className={styles["notification-inline-error"]} role="alert">
              {error}
            </p>
          )}
        </div>

        {hasMore && (
          <Footer className={styles["notification-panel-footer"]}>
            <button
              type="button"
              disabled={loadingMore}
              aria-busy={loadingMore}
              onClick={onLoadMore}
            >
              {loadingMore ? t("common.loading") : t("notifications.more")}
            </button>
          </Footer>
        )}
      </section>
    </Dialog>
  );
}

function NotificationSkeleton() {
  const { t } = useLocale();
  return (
    <div
      className={styles["notification-skeleton"]}
      aria-label={t("notifications.loading")}
    >
      {[0, 1, 2].map((item) => (
        <span key={item}>
          <i />
          <b />
          <small />
        </span>
      ))}
    </div>
  );
}
