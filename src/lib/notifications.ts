export function notificationsSupported() {
  return "Notification" in window;
}
export async function enableNotifications() {
  if (!notificationsSupported())
    return {
      enabled: false,
      reason: "Notifications are not supported by this browser.",
    };
  if (Notification.permission === "denied")
    return {
      enabled: false,
      reason: "Notifications are blocked in browser settings.",
    };
  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  return {
    enabled: permission === "granted",
    reason:
      permission === "granted"
        ? "Focus notifications enabled."
        : "Permission was not granted.",
  };
}
export function notifyFocusComplete(title: string) {
  if (notificationsSupported() && Notification.permission === "granted")
    new Notification("Focus complete", {
      body: `Time is up for ${title}.`,
      icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
    });
}
