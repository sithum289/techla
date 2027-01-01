/**
 * Client-Side Studio Branded Poster Generator for TECHLA.LK
 * Renders crisp 1080x1080 (Facebook / Instagram) and 1080x1920 (TikTok / Reels)
 * promotional posters directly from live product data + images.
 */

import { API_BASE_URL } from '../constants/api';

const tryLoadImg = (url, useCors = false) =>
  new Promise((resolve) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

const loadImageSafe = async (src) => {
  if (!src) return null;
  const trimmed = String(src).trim();
  if (!trimmed) return null;

  // Data URLs & same-origin /products/... images load directly with zero CORS issues
  if (trimmed.startsWith('data:') || trimmed.startsWith('/') || trimmed.startsWith(window.location.origin)) {
    return tryLoadImg(trimmed, false);
  }

  // External HTTPS images (e.g. Firebase Storage OMS photos): load via our CORS-enabled backend proxy first
  if (/^https?:\/\//i.test(trimmed)) {
    const proxyUrl = `${API_BASE_URL}/marketing/image-proxy?url=${encodeURIComponent(trimmed)}`;
    const proxied = await tryLoadImg(proxyUrl, true);
    if (proxied) return proxied;
    return tryLoadImg(trimmed, true);
  }

  return tryLoadImg(trimmed, false);
};

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const wrapLines = (ctx, text, maxWidth, maxLines = 2) => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) {
    let finalLine = line;
    if (lines.length === maxLines - 1 && words.length > 0) {
      while (ctx.measureText(finalLine).width > maxWidth && finalLine.length > 5) {
        finalLine = finalLine.slice(0, -2) + '…';
      }
    }
    lines.push(finalLine);
  }
  return lines.slice(0, maxLines);
};

export async function renderTechlaPromoPoster(post, aspect = 'square', mimeType = 'image/png') {
  const isVertical = aspect === 'vertical';
  const W = 1080;
  const H = isVertical ? 1920 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Deep TECHLA Branded Gradient Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#040b1c');
  bg.addColorStop(0.5, '#091a3e');
  bg.addColorStop(1, '#021229');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Glowing cyan/blue radial accents
  const glow1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 460);
  glow1.addColorStop(0, 'rgba(0, 174, 255, 0.34)');
  glow1.addColorStop(1, 'rgba(0, 174, 255, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W * 0.12, H * 0.85, 20, W * 0.12, H * 0.85, 420);
  glow2.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow2.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative tech grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 60) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // 2. Top Brand Header + Offer Badge
  const padX = 64;
  const topY = isVertical ? 90 : 54;

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  ctx.fillText('TECH', padX, topY + 38);
  const techWidth = ctx.measureText('TECH').width;
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('LA.LK', padX + techWidth, topY + 38);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  ctx.fillText('YOUR TECHNICAL PARTNER • SRI LANKA', padX, topY + 68);

  // Offer / Promo Pill (Top Right)
  const badgeText = String(post.posterBadge || 'TECHLA DEAL').toUpperCase().slice(0, 22);
  ctx.font = '900 26px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const badgeW = Math.max(240, ctx.measureText(badgeText).width + 58);
  const badgeH = 58;
  const badgeX = W - padX - badgeW;
  const badgeY = topY + 6;
  const badgeGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + badgeH);
  badgeGrad.addColorStop(0, '#f59e0b');
  badgeGrad.addColorStop(1, '#facc15');
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 29);
  ctx.fillStyle = badgeGrad;
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + 38);
  ctx.textAlign = 'left';

  // 3. White Product Showcase Card
  const cardX = padX;
  const cardY = isVertical ? 230 : 158;
  const cardW = W - padX * 2;
  const cardH = isVertical ? 820 : 490;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Subtle card border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Draw product image centered inside card
  const productImg = await loadImageSafe(post.productImage);
  if (productImg) {
    const innerPad = 36;
    const availW = cardW - innerPad * 2;
    const availH = cardH - innerPad * 2;
    const scale = Math.min(availW / productImg.width, availH / productImg.height);
    const drawW = productImg.width * scale;
    const drawH = productImg.height * scale;
    const drawX = cardX + (cardW - drawW) / 2;
    const drawY = cardY + (cardH - drawH) / 2;
    ctx.drawImage(productImg, drawX, drawY, drawW, drawH);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 30px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TECHLA.LK OFFICIAL PRODUCT', cardX + cardW / 2, cardY + cardH / 2);
    ctx.textAlign = 'left';
  }

  // Category tag inside top-left of white card
  const catLabel = String(post.productCategory || 'TECHLA').toUpperCase().slice(0, 26);
  ctx.font = '800 20px "Plus Jakarta Sans", Arial, sans-serif';
  const catW = ctx.measureText(catLabel).width + 36;
  drawRoundedRect(ctx, cardX + 24, cardY + 24, catW, 42, 14);
  ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
  ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.fillText(catLabel, cardX + 42, cardY + 52);

  // 4. Headline & Offer Pricing Block
  const textStartY = cardY + cardH + (isVertical ? 85 : 54);
  const headline = post.posterHeadline || post.productTitle || 'TECHLA Special Offer';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${isVertical ? 48 : 38}px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif`;
  const titleLines = wrapLines(ctx, headline, W - padX * 2, isVertical ? 3 : 2);
  let curY = textStartY;
  for (const line of titleLines) {
    ctx.fillText(line, padX, curY);
    curY += isVertical ? 60 : 48;
  }

  // Price Box
  const priceBoxY = curY + (isVertical ? 28 : 14);
  const priceBoxH = isVertical ? 210 : 146;
  drawRoundedRect(ctx, padX, priceBoxY, W - padX * 2, priceBoxH, 28);
  const pGrad = ctx.createLinearGradient(padX, priceBoxY, W - padX, priceBoxY + priceBoxH);
  pGrad.addColorStop(0, 'rgba(30, 58, 138, 0.72)');
  pGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
  ctx.fillStyle = pGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const price = Number(post.productPrice || 0);
  const originalPrice = Number(post.productOriginalPrice || 0);
  const hasOffer = originalPrice > price && price > 0;
  const kokoMonthly = Math.round(price / 3);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(hasOffer ? 'SPECIAL OFFER PRICE' : 'OFFICIAL TECHLA PRICE', padX + 34, priceBoxY + 44);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${isVertical ? 74 : 58}px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif`;
  const priceStr = `LKR ${price.toLocaleString('en-US')}`;
  ctx.fillText(priceStr, padX + 34, priceBoxY + (isVertical ? 124 : 112));

  if (hasOffer) {
    const pWidth = ctx.measureText(priceStr).width;
    const oldStr = `LKR ${originalPrice.toLocaleString('en-US')}`;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 ${isVertical ? 32 : 26}px "Plus Jakarta Sans", Arial, sans-serif`;
    const oldX = padX + 34 + pWidth + 24;
    const oldY = priceBoxY + (isVertical ? 118 : 106);
    if (oldX + ctx.measureText(oldStr).width < W - padX - 24) {
      ctx.fillText(oldStr, oldX, oldY);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(oldX - 4, oldY - 9);
      ctx.lineTo(oldX + ctx.measureText(oldStr).width + 4, oldY - 9);
      ctx.stroke();
    }
  }

  // Koko 3x Pill
  if (price > 0) {
    const kokoText = `KOKO 3x LKR ${kokoMonthly.toLocaleString('en-US')} (0%)`;
    ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
    const kw = ctx.measureText(kokoText).width + 36;
    const kx = isVertical ? padX + 34 : W - padX - kw - 28;
    const ky = isVertical ? priceBoxY + 148 : priceBoxY + 26;
    drawRoundedRect(ctx, kx, ky, kw, 44, 14);
    ctx.fillStyle = '#7c3aed';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kokoText, kx + 18, ky + 30);
  }

  // Subheadline / Warranty Line
  const subY = priceBoxY + priceBoxH + (isVertical ? 54 : 36);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 ${isVertical ? 28 : 22}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(
    `✓  ${String(post.posterSubheadline || 'Island-wide Delivery • Verified Warranty').slice(0, 62)}`,
    padX,
    subY
  );

  // 5. Footer CTA Bar
  const footH = isVertical ? 120 : 88;
  const footY = H - footH;
  const footGrad = ctx.createLinearGradient(0, footY, W, H);
  footGrad.addColorStop(0, '#0284c7');
  footGrad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = footGrad;
  ctx.fillRect(0, footY, W, footH);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${isVertical ? 34 : 28}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText('ORDER NOW:  WWW.TECHLA.LK', padX, footY + (isVertical ? 52 : 40));

  ctx.fillStyle = '#e0f2fe';
  ctx.font = `700 ${isVertical ? 24 : 20}px "Plus Jakarta Sans", Arial, sans-serif`;
  const hotline = String(post.hotline || '+94 75 640 4100').split('/')[0].trim();
  ctx.fillText(`Hotline / WhatsApp: ${hotline}  •  Island-wide Delivery`, padX, footY + (isVertical ? 90 : 68));

  return mimeType === 'image/jpeg'
    ? canvas.toDataURL('image/jpeg', 0.92)
    : canvas.toDataURL('image/png');
}
