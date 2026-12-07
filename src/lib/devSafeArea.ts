// Development aid: open the app with ?iphone (e.g. http://localhost:1420/?iphone) to see it as on an
// iPhone 14 Pro opened from the Home Screen. Desktop browsers report no safe areas, so this sets
// the ones App.css reads and draws what the status bar, Dynamic Island and home indicator cover.
// Only used in `npm run dev`; use it with the browser's device toolbar set to 393 x 852.

const SAFE_TOP = 59;
const SAFE_BOTTOM = 34;

export function applyDevSafeArea() {
  if (!new URLSearchParams(location.search).has("iphone")) return;

  const root = document.documentElement;
  root.style.setProperty("--debug-safe-top", `${SAFE_TOP}px`);
  root.style.setProperty("--debug-safe-bottom", `${SAFE_BOTTOM}px`);

  const frame = document.createElement("div");
  frame.setAttribute("aria-hidden", "true");
  frame.innerHTML = `
    <div style="position:fixed;inset:0 0 auto 0;height:${SAFE_TOP}px;background:rgba(255,0,80,.15);border-bottom:1px dashed #f05;z-index:2147483647;pointer-events:none">
      <div style="position:absolute;left:50%;top:11px;transform:translateX(-50%);width:126px;height:37px;border-radius:20px;background:#000"></div>
      <div style="position:absolute;left:30px;top:18px;color:#fff;font:600 16px -apple-system,system-ui,sans-serif">9:41</div>
    </div>
    <div style="position:fixed;inset:auto 0 0 0;height:${SAFE_BOTTOM}px;background:rgba(255,0,80,.15);border-top:1px dashed #f05;z-index:2147483647;pointer-events:none">
      <div style="position:absolute;left:50%;bottom:8px;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:#fff"></div>
    </div>`;
  document.body.appendChild(frame);
}
