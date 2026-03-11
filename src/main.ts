// main.ts — entry point of our app
// Now connects to canvas.ts to draw the banner after bg removal

import { removeBackground } from './api/huggingface';
import { drawBanner } from './banner/canvas';
import type { CanvasImage } from './banner/canvas';
import './style.css';

// ── TYPE ──────────────────────────────────────────────────────
type ImageItem = {
  id: number;
  file: File;
  originalUrl: string;
  cleanUrl: string;
  rank: number;
};

// ── STATE ─────────────────────────────────────────────────────
let images: ImageItem[] = [];
let nextId = 0;

// ── GET HTML ELEMENTS ─────────────────────────────────────────
const fileInputSingle   = document.getElementById('file-input-single') as HTMLInputElement;
const fileInputMultiple = document.getElementById('file-input-multiple') as HTMLInputElement;
const btnUploadSingle   = document.getElementById('btn-upload-single') as HTMLButtonElement;
const btnUploadMultiple = document.getElementById('btn-upload-multiple') as HTMLButtonElement;
const imageListEl       = document.getElementById('image-list') as HTMLDivElement;
const generateBtn       = document.getElementById('generate-btn') as HTMLButtonElement;
const statusText        = document.getElementById('status') as HTMLParagraphElement;
const canvas            = document.getElementById('banner-canvas') as HTMLCanvasElement;

// ── CUSTOMIZATION INPUTS ──────────────────────────────────────
// These let user control how the banner looks
const bgColorInput   = document.getElementById('bg-color') as HTMLInputElement;
const textInput      = document.getElementById('banner-text') as HTMLInputElement;
const textColorInput = document.getElementById('text-color') as HTMLInputElement;
const sizeSelect     = document.getElementById('banner-size') as HTMLSelectElement;
const downloadBtn    = document.getElementById('download-btn') as HTMLButtonElement;

// ── BUTTON CLICKS OPEN FILE PICKERS ──────────────────────────
btnUploadSingle.addEventListener('click', () => fileInputSingle.click());
btnUploadMultiple.addEventListener('click', () => fileInputMultiple.click());

// ── HANDLE SINGLE FILE ────────────────────────────────────────
fileInputSingle.addEventListener('change', () => {
  const file = fileInputSingle.files?.[0];
  if (!file) return;
  addImage(file);
});

// ── HANDLE MULTIPLE FILES ─────────────────────────────────────
fileInputMultiple.addEventListener('change', () => {
  const files = fileInputMultiple.files;
  if (!files) return;
  Array.from(files).forEach(file => addImage(file));
});

// ── ADD IMAGE ─────────────────────────────────────────────────
function addImage(file: File) {
  const originalUrl = URL.createObjectURL(file);
  images.push({
    id: nextId++,
    file,
    originalUrl,
    cleanUrl: '',
    rank: 7,
  });
  renderImageList();
}

// ── RENDER IMAGE LIST ─────────────────────────────────────────
function renderImageList() {
  if (images.length === 0) {
    imageListEl.innerHTML = '<p>No images yet</p>';
    generateBtn.style.display = 'none';
    return;
  }

  generateBtn.style.display = 'block';
  imageListEl.innerHTML = '';

  images.forEach(img => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <img src="${img.originalUrl}" alt="uploaded image" />
      <div class="img-info">
        <p class="img-name">${img.file.name}</p>
        <label>Rank: <span id="rank-val-${img.id}">${img.rank}</span></label>
        <input
          type="range"
          min="1" max="10"
          value="${img.rank}"
          data-id="${img.id}"
          class="rank-slider"
        />
        <p class="img-status">
          ${img.cleanUrl ? '✅ BG Removed' : '⏳ Pending'}
        </p>
      </div>
      <button class="remove-btn" data-id="${img.id}">✕</button>
    `;
    imageListEl.appendChild(card);
  });

  // Rank slider events
  document.querySelectorAll('.rank-slider').forEach(slider => {
    slider.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement;
      const id = parseInt(el.dataset.id!);
      const val = parseInt(el.value);
      const img = images.find(i => i.id === id);
      if (img) {
        img.rank = val;
        const rankVal = document.getElementById(`rank-val-${id}`);
        if (rankVal) rankVal.textContent = String(val);
      }
    });
  });

  // Remove button events
  document.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const el = e.target as HTMLButtonElement;
      const id = parseInt(el.dataset.id!);
      images = images.filter(i => i.id !== id);
      renderImageList();
    });
  });
}

// ── GENERATE BANNER ───────────────────────────────────────────
// This is the main function that:
// 1. Removes bg from all images
// 2. Reads settings from controls
// 3. Calls drawBanner() from canvas.ts
generateBtn.addEventListener('click', async () => {

  generateBtn.disabled = true;
  statusText.textContent = 'Processing images...';

  // Step 1 — remove bg from all pending images
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    if (img.cleanUrl) continue; // already done skip

    statusText.textContent = `Removing background ${i + 1} of ${images.length}...`;

    const result = await removeBackground(img.file);

    // if success use clean image otherwise fallback to original
    img.cleanUrl = result.success ? result.objectUrl : img.originalUrl;
  }

  statusText.textContent = 'Drawing banner...';

  // Step 2 — build CanvasImage array for canvas.ts
  // We only pass what canvas.ts needs — cleanUrl and rank
  const canvasImages: CanvasImage[] = images.map(img => ({
    cleanUrl: img.cleanUrl,
    rank: img.rank,
  }));

  // Step 3 — read banner size from select dropdown
  // value is like "1200x630" so we split by x to get width and height
  const [width, height] = sizeSelect.value.split('x').map(Number);

  // Step 4 — call drawBanner from canvas.ts with all settings
  await drawBanner(canvas, canvasImages, {
    bgColor: bgColorInput.value,
    text: textInput.value,
    textColor: textColorInput.value,
    width,
    height,
  });

  // Show download button after banner is drawn
  downloadBtn.style.display = 'block';
  statusText.textContent = 'Banner ready!';
  generateBtn.disabled = false;

  // Re-render image list to show updated status badges
  renderImageList();
});

// ── DOWNLOAD BANNER ───────────────────────────────────────────
// canvas.toDataURL converts canvas pixels to a PNG data URL
// we create a temporary <a> link and click it to trigger download
downloadBtn.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = 'banner.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
});