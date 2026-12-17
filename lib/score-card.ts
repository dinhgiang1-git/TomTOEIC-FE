'use client';

export type ScoreCardPart = {
  part: number;
  correct: number;
  total: number;
  pct: number;
};

export type ScoreCardPayload = {
  learnerName: string;
  testTitle: string;
  estimatedTotal: number | null;
  estimatedListening: number | null;
  estimatedReading: number | null;
  correctCount: number;
  totalCount: number;
  parts: ScoreCardPart[];
  referralCode?: string | null;
  en?: boolean;
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function downloadScoreCardPng(payload: ScoreCardPayload): void {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const en = Boolean(payload.en);

  // Rich dark-indigo gradient background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#181428');
  bg.addColorStop(0.55, '#251e3e');
  bg.addColorStop(1, '#12182b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient gold glow
  const glow = ctx.createRadialGradient(980, 120, 20, 980, 120, 420);
  glow.addColorStop(0, 'rgba(255, 207, 96, 0.24)');
  glow.addColorStop(1, 'rgba(255, 207, 96, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  drawRoundRect(ctx, 36, 36, width - 72, height - 72, 28);
  ctx.strokeStyle = 'rgba(255, 214, 117, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header Brand
  ctx.fillStyle = '#ffcf60';
  ctx.font = '800 28px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('TomTOEIC', 76, 98);

  ctx.fillStyle = 'rgba(255, 249, 236, 0.72)';
  ctx.font = '600 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(
    en ? 'TOEIC PRACTICE RESULT CARD' : 'THẺ THÀNH TÍCH LUYỆN THI TOEIC',
    240,
    96,
  );

  // Learner & Test Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(payload.learnerName.slice(0, 36), 76, 158);

  ctx.fillStyle = '#b9c6e8';
  ctx.font = '500 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(payload.testTitle.slice(0, 56), 76, 194);

  // Left Score Hero Box
  drawRoundRect(ctx, 76, 224, 420, 240, 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 207, 96, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffe59a';
  ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(en ? 'ESTIMATED SCORE' : 'ĐIỂM ƯỚC TÍNH', 110, 268);

  const mainScore = payload.estimatedTotal != null
    ? `${payload.estimatedTotal}`
    : `${payload.correctCount}/${payload.totalCount}`;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(mainScore, 110, 358);

  if (payload.estimatedTotal != null) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '700 28px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('/ 990', 300, 354);
  }

  ctx.fillStyle = '#92ebd3';
  ctx.font = '700 20px system-ui, -apple-system, Segoe UI, sans-serif';
  const subline =
    payload.estimatedListening != null && payload.estimatedReading != null
      ? `Listening ${payload.estimatedListening}  ·  Reading ${payload.estimatedReading}`
      : `${en ? 'Correct' : 'Đúng'} ${payload.correctCount}/${payload.totalCount} (${Math.round((payload.correctCount * 100) / Math.max(1, payload.totalCount))}%)`;
  ctx.fillText(subline, 110, 412);

  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '500 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(
    `${en ? 'Accuracy' : 'Độ chính xác'}: ${payload.correctCount}/${payload.totalCount} ${en ? 'questions' : 'câu'}`,
    110,
    444,
  );

  // Right Part Breakdown
  drawRoundRect(ctx, 524, 224, 600, 240, 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 206, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#b4ceff';
  ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(en ? 'PART BREAKDOWN' : 'PHÂN TÍCH THEO PART', 554, 264);

  const visibleParts = payload.parts.slice(0, 7);
  visibleParts.forEach((row, idx) => {
    const y = 294 + idx * 24;
    ctx.fillStyle = '#eef2ff';
    ctx.font = '600 16px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`Part ${row.part}`, 554, y);

    const barX = 636;
    const barW = 350;
    drawRoundRect(ctx, barX, y - 12, barW, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();

    const fillW = Math.max(8, Math.round((barW * Math.min(100, row.pct)) / 100));
    drawRoundRect(ctx, barX, y - 12, fillW, 12, 6);
    ctx.fillStyle = row.pct >= 75 ? '#58d5b3' : row.pct >= 50 ? '#ffcf60' : '#ff7b89';
    ctx.fill();

    ctx.fillStyle = '#d8e2ff';
    ctx.font = '600 15px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`${row.correct}/${row.total} (${row.pct}%)`, 1002, y);
  });

  // Footer Viral Referral Strip
  drawRoundRect(ctx, 76, 494, width - 152, 72, 16);
  ctx.fillStyle = 'rgba(255, 207, 96, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 207, 96, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffe59a';
  ctx.font = '700 20px system-ui, -apple-system, Segoe UI, sans-serif';
  const cta = payload.referralCode
    ? en
      ? `Join me on TomTOEIC · Use code ${payload.referralCode} for 3 FREE Premium days!`
      : `Luyện TOEIC cùng mình · Nhập mã ${payload.referralCode} nhận ngay 3 ngày Premium miễn phí!`
    : en
      ? 'Practice 20 Full TOEIC Tests + AI Coach on TomTOEIC'
      : 'Luyện 20 đề TOEIC Full Test + Chấm AI chuyên sâu tại TomTOEIC';
  ctx.fillText(cta, 104, 538);

  const link = document.createElement('a');
  link.download = `tomtoeic-score-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
