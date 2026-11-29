export interface StandaloneHtmlExportOptions {
	readonly title: string;
	readonly backgroundColor: string;
	readonly colorScheme: "light" | "dark";
}

function escapeHtmlText(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

/**
 * Wraps a serialized SVG scene into a zero-network, self-contained offline
 * HTML5 interactive viewer with pan, wheel zoom, fit, and keyboard zoom.
 */
export function serializeMindMapToStandaloneHtml(
	svgMarkup: string,
	options: StandaloneHtmlExportOptions,
): string {
	const inlineSvg = svgMarkup.replace(/^\s*<\?xml[^>]*\?>\s*/i, "");
	const safeTitle = escapeHtmlText(options.title.trim() || "MindBraid");
	const safeBackground = escapeHtmlText(
		options.backgroundColor.trim() ||
			(options.colorScheme === "dark" ? "#1e1e24" : "#ffffff"),
	);
	const isDark = options.colorScheme === "dark";
	const fgColor = isDark ? "#f4f5f7" : "#1f2328";
	const chromeBg = isDark ? "rgba(32, 34, 42, 0.88)" : "rgba(255, 255, 255, 0.92)";
	const chromeBorder = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.14)";

	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle} — MindBraid</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: ${safeBackground};
    color: ${fgColor};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .viewer-bar {
    position: fixed;
    top: 14px;
    left: 16px;
    right: 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
    z-index: 10;
  }
  .viewer-pill {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 999px;
    background: ${chromeBg};
    border: 1px solid ${chromeBorder};
    backdrop-filter: blur(10px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
    font-size: 13px;
  }
  .viewer-title { font-weight: 600; max-width: 48vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .viewer-btn {
    border: 1px solid ${chromeBorder};
    background: transparent;
    color: inherit;
    border-radius: 6px;
    padding: 3px 9px;
    font-size: 12px;
    cursor: pointer;
  }
  .viewer-btn:hover { background: ${isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.06)"}; }
  .viewer-stage {
    width: 100%;
    height: 100%;
    cursor: grab;
    touch-action: none;
    overflow: hidden;
    position: relative;
  }
  .viewer-stage.dragging { cursor: grabbing; }
  .viewer-canvas {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    will-change: transform;
  }
  .viewer-canvas svg { display: block; }
</style>
</head>
<body>
  <header class="viewer-bar">
    <div class="viewer-pill"><span class="viewer-title">${safeTitle}</span></div>
    <div class="viewer-pill">
      <button type="button" class="viewer-btn" id="mb-zoom-out" aria-label="Zoom out">-</button>
      <span id="mb-zoom-pct">100%</span>
      <button type="button" class="viewer-btn" id="mb-zoom-in" aria-label="Zoom in">+</button>
      <button type="button" class="viewer-btn" id="mb-fit">Fit</button>
      <button type="button" class="viewer-btn" id="mb-reset">100%</button>
    </div>
  </header>
  <main class="viewer-stage" id="mb-stage">
    <div class="viewer-canvas" id="mb-canvas">${inlineSvg}</div>
  </main>
  <script>
    (function () {
      const stage = document.getElementById("mb-stage");
      const canvas = document.getElementById("mb-canvas");
      const pct = document.getElementById("mb-zoom-pct");
      const svg = canvas.querySelector("svg");
      let scale = 1;
      let tx = 0;
      let ty = 0;
      let dragging = false;
      let startX = 0;
      let startY = 0;

      function apply() {
        canvas.style.transform = "translate(" + tx + "px, " + ty + "px) scale(" + scale + ")";
        pct.textContent = Math.round(scale * 100) + "%";
      }

      function fitView() {
        if (!svg) return;
        const w = Number(svg.getAttribute("width")) || svg.getBoundingClientRect().width || 800;
        const h = Number(svg.getAttribute("height")) || svg.getBoundingClientRect().height || 600;
        const vw = stage.clientWidth || window.innerWidth;
        const vh = stage.clientHeight || window.innerHeight;
        const pad = 48;
        scale = Math.min(2, Math.max(0.1, Math.min((vw - pad) / w, (vh - pad) / h)));
        tx = (vw - w * scale) / 2;
        ty = (vh - h * scale) / 2;
        apply();
      }

      function zoomAt(factor, cx, cy) {
        const nextScale = Math.min(4, Math.max(0.1, scale * factor));
        const ratio = nextScale / scale;
        tx = cx - (cx - tx) * ratio;
        ty = cy - (cy - ty) * ratio;
        scale = nextScale;
        apply();
      }

      stage.addEventListener("pointerdown", function (e) {
        dragging = true;
        startX = e.clientX - tx;
        startY = e.clientY - ty;
        stage.classList.add("dragging");
        stage.setPointerCapture(e.pointerId);
      });
      stage.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        tx = e.clientX - startX;
        ty = e.clientY - startY;
        apply();
      });
      stage.addEventListener("pointerup", function () {
        dragging = false;
        stage.classList.remove("dragging");
      });
      stage.addEventListener("wheel", function (e) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        zoomAt(factor, e.clientX, e.clientY);
      }, { passive: false });
      stage.addEventListener("dblclick", fitView);
      document.getElementById("mb-zoom-in").addEventListener("click", function () {
        zoomAt(1.2, window.innerWidth / 2, window.innerHeight / 2);
      });
      document.getElementById("mb-zoom-out").addEventListener("click", function () {
        zoomAt(0.84, window.innerWidth / 2, window.innerHeight / 2);
      });
      document.getElementById("mb-fit").addEventListener("click", fitView);
      document.getElementById("mb-reset").addEventListener("click", function () {
        scale = 1;
        fitView();
        const vw = stage.clientWidth || window.innerWidth;
        const vh = stage.clientHeight || window.innerHeight;
        const w = Number(svg && svg.getAttribute("width")) || 800;
        const h = Number(svg && svg.getAttribute("height")) || 600;
        scale = 1;
        tx = (vw - w) / 2;
        ty = (vh - h) / 2;
        apply();
      });
      fitView();
    })();
  </script>
</body>
</html>
`;
}
