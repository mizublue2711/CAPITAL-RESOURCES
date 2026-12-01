# Keepsake Banner Suite (Universal Atomic Block)

Pure Vanilla ES Module component for rendering interactive 3D folding keepsake banner collections with fluid multi-layer parametric assembly and live telemetry.

## Features
- **Zero External Dependencies**: Pure Vanilla JS/CSS (No GSAP, No Brand IP hardcoding).
- **Responsive 3D Parabolic Fan-Out**: Smooth fold/unfold animation and 180° card flip specs telemetry.
- **Parametric Multi-Layer Canvas**: 5 spring reveal keyframes (`remotionBgReveal`, `remotionCutoutRise`, `remotionTypoGlide`, `remotionFeatureCardPop`, `remotionBadgeBounce`).
- **Tri-lingual Locales**: Out-of-the-box support for `en`, `vi`, and `ko`.
- **CSS Variables Theming**: Fully customizable via `var(--cap-folder-bg)`, `var(--cap-accent-cyan)`, etc.

## Quick Start (3 Lines)

```html
<!-- 1. Nạp CSS Engine -->
<link rel="stylesheet" href="./style.css">

<!-- 2. Khung chứa DOM -->
<div id="banner-suite-container"></div>

<!-- 3. Kích hoạt ES Module Controller -->
<script type="module">
  import { KeepsakeBannerSuite } from './index.js';
  import config from './contract-sample.json' with { type: 'json' };

  const suite = new KeepsakeBannerSuite({
    ...config,
    containerSelector: '#banner-suite-container'
  });
  suite.mount();
</script>
```

## Lifecycle API
- `suite.mount()`: Renders DOM, binds ResizeObserver, click & keyboard controls.
- `suite.destroy()`: Disconnects observers, cleans up event listeners, and empties container.
- `suite.setLocale(dict, 'vi' | 'en' | 'ko')`: Dynamically updates translations without losing open state.
