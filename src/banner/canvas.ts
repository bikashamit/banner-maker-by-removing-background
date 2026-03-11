// canvas.ts — handles ALL banner drawing
//
// HOW CANVAS WORKS:
// <canvas> is like a blank paper in HTML
// ctx (context) is our pen — we use it to draw shapes, images, text
// Everything is drawn by coordinates — x (left-right) y (up-down)
//
//  0,0 ──────────────── width,0
//   │                      │
//   │    this is canvas     │
//   │                      │
//  0,height ────── width,height

// ── TYPE ─────────────────────────────────────────────────────
// This describes what each image needs to draw on canvas
// We import ImageItem type from main.ts
export type CanvasImage = {
  cleanUrl: string;  // bg removed image URL
  rank: number;      // 1-10 — determines how wide image appears
};

// ── RANK TO WIDTH PERCENT ─────────────────────────────────────
// This function converts a rank number into a width percentage
// rank 8-10 → takes 30% of banner width  (most important)
// rank 5-7  → takes 20% of banner width  (medium)
// rank 1-4  → takes 10% of banner width  (least important)
function rankToWidthPercent(rank: number): number {
  if (rank >= 8) return 0.30;
  if (rank >= 5) return 0.20;
  return 0.10;
}

// ── LOAD IMAGE ────────────────────────────────────────────────
// Browser needs to fully load an image before we can draw it
// This function wraps that in a Promise so we can await it
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {

    const img = new Image();

    // crossOrigin needed because our images come from
    // Hugging Face (different domain) — without this
    // canvas will block drawing for security reasons
    img.crossOrigin = 'anonymous';

    // When image fully loaded — resolve the promise
    img.onload = () => resolve(img);

    // If image fails to load — reject the promise
    img.onerror = () => reject(new Error('Failed to load image: ' + url));

    // Setting src starts the loading
    img.src = url;
  });
}

// ── MAIN DRAW FUNCTION ────────────────────────────────────────
// This is the function main.ts will call
// It takes canvas element, list of images, and settings
// and draws the complete banner
export async function drawBanner(
  canvas: HTMLCanvasElement,
  canvasImages: CanvasImage[],
  settings: {
    bgColor: string;    // background color e.g. '#1a1a2e'
    text: string;       // banner text e.g. 'My Banner'
    textColor: string;  // text color e.g. '#ffffff'
    width: number;      // canvas width in pixels
    height: number;     // canvas height in pixels
  }
): Promise<void> {

  // Set canvas size
  // This also clears the canvas automatically
  canvas.width = settings.width;
  canvas.height = settings.height;

  // Get drawing context — this is our pen
  // '2d' means we are drawing in 2 dimensions
  const ctx = canvas.getContext('2d')!;
  // the ! tells TypeScript we are sure this wont be null

  // ── STEP 1: DRAW BACKGROUND ──────────────────────────────
  // fillStyle sets the color for next fill operation
  ctx.fillStyle = settings.bgColor;
  // fillRect draws a filled rectangle
  // fillRect(x, y, width, height)
  // we fill the entire canvas
  ctx.fillRect(0, 0, settings.width, settings.height);

  // ── STEP 2: LOAD ALL IMAGES ───────────────────────────────
  // Promise.all waits for ALL images to load at same time
  // much faster than loading one by one
  const loadedImages = await Promise.all(
    canvasImages.map(img => loadImage(img.cleanUrl))
  );

  // ── STEP 3: CALCULATE WIDTHS ──────────────────────────────
  // First get raw total of all widths
  const rawTotal = canvasImages.reduce(
    (sum, img) => sum + rankToWidthPercent(img.rank), 0
  );

  // We use 90% of canvas width for images
  // leaving 5% padding on each side
  const availableWidth = settings.width * 0.90;
  const startX = settings.width * 0.05; // 5% left padding

  // Image height — 75% of canvas height
  // positioned 10% from top
  const imgHeight = settings.height * 0.75;
  const imgTop = settings.height * 0.10;

  // ── STEP 4: DRAW EACH IMAGE ───────────────────────────────
  let currentX = startX; // tracks where next image starts

  canvasImages.forEach((imgData, index) => {
    const loadedImg = loadedImages[index];

    // Calculate this image's width based on its rank
    const widthPercent = rankToWidthPercent(imgData.rank) / rawTotal;
    const slotWidth = availableWidth * widthPercent;

    // Keep image aspect ratio (dont stretch it)
    // aspect ratio = original width / original height
    const aspectRatio = loadedImg.naturalWidth / loadedImg.naturalHeight;
    const drawHeight = Math.min(imgHeight, slotWidth / aspectRatio);
    const drawWidth = drawHeight * aspectRatio;

    // Center image horizontally in its slot
    const drawX = currentX + (slotWidth - drawWidth) / 2;

    // Bottom align image in its slot
    const drawY = imgTop + (imgHeight - drawHeight);

    // drawImage(image, x, y, width, height)
    // this actually places the image on canvas
    ctx.drawImage(loadedImg, drawX, drawY, drawWidth, drawHeight);

    // Move x forward for next image
    currentX += slotWidth;
  });

  // ── STEP 5: DRAW TEXT ─────────────────────────────────────
  if (settings.text) {

    // Font size = 7% of canvas height
    const fontSize = Math.round(settings.height * 0.07);

    // font format: 'bold SIZE FAMILY'
    ctx.font = `bold ${fontSize}px sans-serif`;

    // Text color
    ctx.fillStyle = settings.textColor;

    // textAlign center means x coordinate is the center of text
    ctx.textAlign = 'center';

    // textBaseline bottom means y coordinate is bottom of text
    ctx.textBaseline = 'bottom';

    // Add shadow so text is readable on any background
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;

    // Draw text at bottom center of canvas
    // x = center of canvas
    // y = 96% from top (4% from bottom)
    ctx.fillText(settings.text, settings.width / 2, settings.height * 0.96);

    // Reset shadow so it doesnt affect future drawing
    ctx.shadowBlur = 0;
  }
}