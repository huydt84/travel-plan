export const formatDuration = (milliseconds, t) => {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0)
    return {
      value: `${hours}h ${String(minutes).padStart(2, "0")}`,
      unit: t("tracker.hoursMinutes"),
    };
  return {
    value: `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
    unit: t("tracker.minutesSeconds"),
  };
};
