// Which kind of device this is, where browsers behave differently.

const userAgent = navigator.userAgent;
export const isAndroid = /Android/i.test(userAgent);
export const isIOS =
  /iPhone|iPad|iPod/.test(userAgent) ||
  (userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1); // iPads say they are Macs
