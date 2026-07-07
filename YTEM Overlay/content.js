/**
 * YouTube Effects Overlay Content Script
 * Automatically injects the layers.png icon/button next to the preview panel close button.
 */

(function () {
  'use strict';

  // State to track current active layer image
  const IMAGES = ['layers.png', 'layers1.png', 'layers2.png', 'layers3.png'];
  const OVERLAYS = [null, '1.png', '2.png', '3.png'];
  let currentImageIndex = 0;

  /**
   * Injects the layers button to the left of the close button
   * @param {HTMLElement} closeBtn
   */
  function injectLayersButton(closeBtn) {
    // Prevent duplicate injections
    if (document.getElementById('yt-effects-overlay-layers-btn')) {
      return;
    }

    // Create the button container
    const layersBtn = document.createElement('button');
    layersBtn.id = 'yt-effects-overlay-layers-btn';
    layersBtn.type = 'button';
    layersBtn.setAttribute('aria-label', 'Layers');
    layersBtn.setAttribute('title', 'Layers');

    // Premium styling matching YouTube's design tokens
    layersBtn.style.position = 'relative';
    layersBtn.style.display = 'inline-flex';
    layersBtn.style.alignItems = 'center';
    layersBtn.style.justifyContent = 'center';
    layersBtn.style.width = '36px';
    layersBtn.style.height = '36px';
    layersBtn.style.border = 'none';
    layersBtn.style.borderRadius = '50%';
    layersBtn.style.backgroundColor = 'transparent';
    layersBtn.style.cursor = 'pointer';
    layersBtn.style.marginRight = '8px';
    layersBtn.style.padding = '0';
    layersBtn.style.outline = 'none';
    layersBtn.style.transition = 'background-color 0.2s ease, transform 0.1s ease';

    // Create the image element
    const img = document.createElement('img');
    img.src = chrome.runtime.getURL(IMAGES[currentImageIndex]);
    img.style.width = '22px';
    img.style.height = '22px';
    img.style.objectFit = 'contain';

    // Dynamic light/dark theme adaptation
    const closeBtnColor = window.getComputedStyle(closeBtn).color;
    const match = closeBtnColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    let isLightTheme = false;

    if (match) {
      const r = parseInt(match[1], 10);
      const g = parseInt(match[2], 10);
      const b = parseInt(match[3], 10);
      // Relative luminance calculation
      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (luminance < 128) {
        isLightTheme = true;
      }
    }

    // If light theme, invert the white layers.png to dark gray/black
    if (isLightTheme) {
      img.style.filter = 'invert(1)';
    }

    layersBtn.appendChild(img);

    // Interactive Styling (Hover, Active/Press States)
    const hoverBg = isLightTheme ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.1)';
    const activeBg = isLightTheme ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.2)';

    layersBtn.addEventListener('mouseenter', () => {
      layersBtn.style.backgroundColor = hoverBg;
    });

    layersBtn.addEventListener('mouseleave', () => {
      layersBtn.style.backgroundColor = 'transparent';
    });

    layersBtn.addEventListener('mousedown', () => {
      layersBtn.style.backgroundColor = activeBg;
      layersBtn.style.transform = 'scale(0.92)';
    });

    layersBtn.addEventListener('mouseup', () => {
      layersBtn.style.backgroundColor = hoverBg;
      layersBtn.style.transform = 'scale(1.0)';
    });

    // Custom action on click
    layersBtn.addEventListener('click', () => {
      currentImageIndex = (currentImageIndex + 1) % IMAGES.length;
      img.src = chrome.runtime.getURL(IMAGES[currentImageIndex]);
      console.log(`[YouTube Effects Overlay] Switched to image: ${IMAGES[currentImageIndex]}`);
      
      // Update canvas overlay based on new state
      updateOverlay();

      // Dispatch custom event for modular extensibility
      layersBtn.dispatchEvent(new CustomEvent('yt-effects-layers-click', {
        bubbles: true,
        detail: {
          image: IMAGES[currentImageIndex],
          index: currentImageIndex
        }
      }));
    });

    // Insert layersBtn as sibling before closeBtn
    if (closeBtn.parentNode) {
      closeBtn.parentNode.insertBefore(layersBtn, closeBtn);
    }
  }

  /**
   * Syncs overlay image on top of the preview canvas
   */
  function updateOverlay() {
    const container = document.querySelector('.ytEffectsEditorPreviewCanvasContainer');
    const canvas = document.querySelector('.ytEffectsEditorPreviewCanvas');

    if (!container || !canvas) {
      return;
    }

    let overlayImg = document.getElementById('yt-effects-canvas-overlay-img');
    
    // If the overlay image is not inside the current container (e.g. DOM recreated), reset it
    if (overlayImg && overlayImg.parentNode !== container) {
      overlayImg.remove();
      overlayImg = null;
    }

    if (!overlayImg) {
      overlayImg = document.createElement('img');
      overlayImg.id = 'yt-effects-canvas-overlay-img';
      overlayImg.style.position = 'absolute';
      overlayImg.style.pointerEvents = 'none';
      overlayImg.style.display = 'none';
      overlayImg.style.zIndex = '10'; // Ensure overlay is rendered on top of the canvas

      // Ensure the container handles absolute positioning
      if (window.getComputedStyle(container).position === 'static') {
        container.style.position = 'relative';
      }

      container.appendChild(overlayImg);

      // Track size changes of the canvas dynamically
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const target = entry.target;
          overlayImg.style.top = target.offsetTop + 'px';
          overlayImg.style.left = target.offsetLeft + 'px';
          overlayImg.style.width = target.offsetWidth + 'px';
          overlayImg.style.height = target.offsetHeight + 'px';
        }
      });
      resizeObserver.observe(canvas);
    }

    const overlayFile = OVERLAYS[currentImageIndex];
    if (overlayFile) {
      overlayImg.src = chrome.runtime.getURL(overlayFile);
      overlayImg.style.display = 'block';
      // Set size and position relative to canvas immediately
      overlayImg.style.top = canvas.offsetTop + 'px';
      overlayImg.style.left = canvas.offsetLeft + 'px';
      overlayImg.style.width = canvas.offsetWidth + 'px';
      overlayImg.style.height = canvas.offsetHeight + 'px';
    } else {
      overlayImg.style.display = 'none';
      overlayImg.src = '';
    }
  }

  // Initial scanning for elements
  const initialCloseBtn = document.querySelector('.ytEffectsPanelHeaderCloseButton');
  if (initialCloseBtn) {
    injectLayersButton(initialCloseBtn);
  }
  updateOverlay();

  // MutationObserver to watch for dynamic DOM insertion
  const observer = new MutationObserver((mutations) => {
    let checkCloseBtn = false;
    let checkOverlay = false;

    for (const mutation of mutations) {
      if (mutation.addedNodes && mutation.addedNodes.length > 0) {
        checkCloseBtn = true;
        checkOverlay = true;
      }
    }

    if (checkCloseBtn) {
      const closeBtn = document.querySelector('.ytEffectsPanelHeaderCloseButton');
      if (closeBtn) {
        injectLayersButton(closeBtn);
      }
    }

    if (checkOverlay) {
      updateOverlay();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
})();
