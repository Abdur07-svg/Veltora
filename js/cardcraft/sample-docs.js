
window.CardCraftSamples = (function () {
  'use strict';

  function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawMockQRCode(ctx, x, y, size) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, size, size);

    ctx.fillStyle = '#0F172A';
    const numCells = 15;
    const cellSize = size / numCells;

    function drawPositionSquare(px, py) {
      ctx.fillRect(px, py, cellSize * 5, cellSize * 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px + cellSize, py + cellSize, cellSize * 3, cellSize * 3);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(px + cellSize * 1.5, py + cellSize * 1.5, cellSize * 2, cellSize * 2);
    }

    drawPositionSquare(x + cellSize, y + cellSize);
    drawPositionSquare(x + size - cellSize * 6, y + cellSize);
    drawPositionSquare(x + cellSize, y + size - cellSize * 6);

    for (let r = 0; r < numCells; r++) {
      for (let c = 0; c < numCells; c++) {

        if (
          (r < 6 && c < 6) ||
          (r < 6 && c > numCells - 7) ||
          (r > numCells - 7 && c < 6)
        ) {
          continue;
        }
        if ((r * 11 + c * 17 + (r ^ c)) % 3 === 0) {
          ctx.fillRect(x + c * cellSize, y + r * cellSize, cellSize, cellSize);
        }
      }
    }
  }

  function drawMockPhoto(ctx, x, y, width, height, bg = '#E2E8F0', fg = '#475569') {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);

    ctx.fillStyle = fg;

    const headRadius = width * 0.22;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height * 0.38, headRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x + width / 2, y + height * 1.05, width * 0.42, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  function drawEmblem(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#475569';

    ctx.fillRect(-size * 0.4, size * 0.3, size * 0.8, size * 0.15);

    ctx.beginPath();
    ctx.arc(0, size * 0.37, size * 0.08, 0, Math.PI * 2);
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
    ctx.arc(-size * 0.22, size * 0.05, size * 0.18, 0, Math.PI * 2);
    ctx.arc(size * 0.22, size * 0.05, size * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawScissorCutLine(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
    ctx.setLineDash([]);

    ctx.fillStyle = '#64748B';
    ctx.font = '14px sans-serif';
    ctx.fillText('✂', x - 16, y + 10);
    ctx.fillText('✂', x + w + 4, y + 10);
    ctx.restore();
  }

  function createSamplePanCanvas() {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    const upperStartY = 60;

    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(60, upperStartY, W - 120, 3);

    drawEmblem(ctx, 120, upperStartY + 45, 36);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px Inter, sans-serif';
    ctx.fillText('आयकर विभाग / INCOME TAX DEPARTMENT', 160, upperStartY + 38);
    ctx.font = '14px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('भारत सरकार / GOVT. OF INDIA — e-PAN LETTER & INSTRUCTIONS', 160, upperStartY + 58);

    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.fillRect(60, upperStartY + 80, W - 120, 110);
    ctx.strokeRect(60, upperStartY + 80, W - 120, 110);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('Permanent Account Number (PAN):', 80, upperStartY + 110);
    ctx.fillStyle = '#2563EB';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('ABCDE1234F', 340, upperStartY + 110);

    ctx.fillStyle = '#475569';
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText('Name: VIKRAM SHARMA', 80, upperStartY + 140);
    ctx.fillText("Father's Name: RAJESH SHARMA", 80, upperStartY + 165);
    ctx.fillText('Date of Birth: 15/08/1990', 480, upperStartY + 140);
    ctx.fillText('Acknowledgment No: 882039481029384', 480, upperStartY + 165);

    ctx.fillStyle = '#64748B';
    ctx.font = '11px Inter, sans-serif';
    for (let i = 0; i < 22; i++) {
      ctx.fillText(
        `• Note ${i + 1}: As per Rule 114 of Income Tax Rules, 1962, this digitally generated e-PAN card is valid across all banking and statutory institutions.`,
        80,
        upperStartY + 230 + i * 26
      );
    }

    const cardW = 540;
    const cardH = 340;
    const cardY = 1220;
    const frontX = 65;
    const backX = 635;

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✂ --- Cut along dashed lines below to extract Physical PAN Card (Front & Back - Lower Portion) --- ✂', W / 2, cardY - 24);
    ctx.textAlign = 'left';

    drawScissorCutLine(ctx, frontX, cardY, cardW, cardH);
    drawScissorCutLine(ctx, backX, cardY, cardW, cardH);

    const frontGrad = ctx.createLinearGradient(frontX, cardY, frontX + cardW, cardY + cardH);
    frontGrad.addColorStop(0, '#EFF6FF');
    frontGrad.addColorStop(0.5, '#F8FAFC');
    frontGrad.addColorStop(1, '#DBEAFE');

    drawRoundedRect(ctx, frontX, cardY, cardW, cardH, 14);
    ctx.fillStyle = frontGrad;
    ctx.fill();
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(frontX, cardY, cardW, 40);

    drawEmblem(ctx, frontX + 30, cardY + 20, 18);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('आयकर विभाग', frontX + 54, cardY + 17);
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('INCOME TAX DEPARTMENT', frontX + 54, cardY + 31);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('भारत सरकार / GOVT. OF INDIA', frontX + cardW - 14, cardY + 24);
    ctx.textAlign = 'left';

    drawMockPhoto(ctx, frontX + 22, cardY + 55, 85, 110, '#E2E8F0', '#334155');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(frontX + 22, cardY + 175, 85, 34);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(frontX + 22, cardY + 175, 85, 34);

    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(frontX + 30, cardY + 195);
    ctx.bezierCurveTo(frontX + 40, cardY + 182, frontX + 60, cardY + 200, frontX + 95, cardY + 185);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '8px Inter, sans-serif';
    ctx.fillText('हस्ताक्षर / Signature', frontX + 25, cardY + 220);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('नाम / Name:', frontX + 125, cardY + 68);
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('VIKRAM SHARMA', frontX + 125, cardY + 84);

    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText("पिता का नाम / Father's Name:", frontX + 125, cardY + 108);
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('RAJESH SHARMA', frontX + 125, cardY + 124);

    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('जन्म की तारीख / Date of Birth:', frontX + 125, cardY + 148);
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('15/08/1990', frontX + 125, cardY + 164);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('स्थायी लेखा संख्या / PAN:', frontX + 125, cardY + 192);
    ctx.font = 'bold 18px monospace';
    ctx.fillText('ABCDE1234F', frontX + 125, cardY + 215);

    drawMockQRCode(ctx, frontX + cardW - 120, cardY + 55, 100);

    ctx.fillStyle = '#D97706';
    ctx.fillRect(frontX, cardY + cardH - 10, cardW, 10);

    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.fillText('[ FRONT SIDE ]', frontX + 20, cardY + cardH - 18);

    const backGrad = ctx.createLinearGradient(backX, cardY, backX + cardW, cardY + cardH);
    backGrad.addColorStop(0, '#F8FAFC');
    backGrad.addColorStop(1, '#EFF6FF');

    drawRoundedRect(ctx, backX, cardY, cardW, cardH, 14);
    ctx.fillStyle = backGrad;
    ctx.fill();
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(backX, cardY, cardW, 36);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('आयकर विभाग / INCOME TAX DEPARTMENT', backX + 20, cardY + 22);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('1. इस कार्ड के खो जाने/पाए जाने पर कृपया सूचित करें / लौटाएं:', backX + 20, cardY + 56);
    ctx.font = '8px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('आयकर पैन सेवा केंद्र, एन एस डी एल ई-गवर्नेंस इन्फ्रास्ट्रक्चर लिमिटेड', backX + 20, cardY + 72);
    ctx.fillText('5वीं मंजिल, मंतरी स्टर्लिंग, प्लॉट नं. 341, सर्वे नं. 997, मॉडल कॉलोनी, पुणे - 411016', backX + 20, cardY + 86);
    ctx.fillText('If found, please return to: Income Tax PAN Services Unit, NSDL e-Gov, Pune - 411016', backX + 20, cardY + 100);

    ctx.fillStyle = '#0F172A';
    for (let b = 0; b < 48; b++) {
      const bw = (b % 4 === 0 || b % 7 === 0) ? 4 : 2;
      ctx.fillRect(backX + 24 + b * 7, cardY + 115, bw, 32);
    }
    ctx.fillStyle = '#64748B';
    ctx.font = '8px monospace';
    ctx.fillText('*ABCDE1234F*', backX + 160, cardY + 160);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.fillText('हेल्पलाइन / Helpline: 020-27218080 | ईमेल / Email: tininfo@proteantech.in', backX + 20, cardY + 185);

    ctx.fillStyle = '#475569';
    ctx.font = '8px Inter, sans-serif';
    ctx.fillText('2. Giving false information or using someone else’s PAN is an offence under the IT Act.', backX + 20, cardY + 205);
    ctx.fillText('3. This card is valid only with photograph & signature of the holder.', backX + 20, cardY + 220);

    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(backX + 20, cardY + 240, cardW - 40, 24);
    ctx.fillStyle = '#64748B';
    ctx.font = '7px monospace';
    ctx.fillText('INCOMETAXDEPARTMENTGOVTOFINDIAPERSNLIDENTIFICATIONNUMBERCR80', backX + 28, cardY + 254);

    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(backX, cardY + cardH - 10, cardW, 10);

    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.fillText('[ BACK SIDE ]', backX + 20, cardY + cardH - 18);

    return canvas;
  }

  function createSampleAadhaarCanvas() {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#EA580C';
    ctx.fillRect(60, 40, W - 120, 6);

    drawEmblem(ctx, 120, 85, 34);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px Inter, sans-serif';
    ctx.fillText('भारतीय विशिष्ट पहचान प्राधिकरण', 160, 78);
    ctx.font = '14px Inter, sans-serif';
    ctx.fillStyle = '#C2410C';
    ctx.fillText('Unique Identification Authority of India', 160, 98);

    ctx.fillStyle = '#FFF7ED';
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1;
    ctx.fillRect(60, 130, W - 120, 160);
    ctx.strokeRect(60, 130, W - 120, 160);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText('To,', 80, 160);
    ctx.fillText('PRIYA PATEL', 80, 185);
    ctx.font = '12px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('D/O: Ramesh Patel, Flat 402, Sunshine Heights', 80, 205);
    ctx.fillText('Sector 18, Gandhinagar, Gujarat - 382018', 80, 225);
    ctx.fillText('Mobile: 98XXXXXX21', 80, 245);

    ctx.fillStyle = '#64748B';
    ctx.font = '11px Inter, sans-serif';
    for (let i = 0; i < 7; i++) {
      ctx.fillText(
        `• Aadhaar is valid throughout the country. It helps in establishing identity through biometric authentication.`,
        80,
        340 + i * 22
      );
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('✂ --- Cut along dotted lines below for Pocket / PVC Card --- ✂', 390, 1150);

    const cardW = 540;
    const cardH = 340;
    const cardY = 1220;
    const cardFrontX = 65;
    const cardBackX = 635;

    drawScissorCutLine(ctx, cardFrontX, cardY, cardW, cardH);
    drawRoundedRect(ctx, cardFrontX, cardY, cardW, cardH, 12);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#EA580C';
    ctx.fillRect(cardFrontX, cardY, cardW, 36);
    drawEmblem(ctx, cardFrontX + 24, cardY + 18, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('भारत सरकार / Government of India', cardFrontX + 50, cardY + 23);

    drawMockPhoto(ctx, cardFrontX + 20, cardY + 54, 85, 105, '#F8FAFC', '#334155');

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('प्रिया पटेल / Priya Patel', cardFrontX + 120, cardY + 75);
    ctx.font = '11px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('जन्म तिथि / DOB: 12/04/1995', cardFrontX + 120, cardY + 102);
    ctx.fillText('महिला / Female', cardFrontX + 120, cardY + 126);

    drawMockQRCode(ctx, cardFrontX + cardW - 110, cardY + 50, 95);

    ctx.fillStyle = '#DC2626';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('5489  2104  8912', cardFrontX + cardW / 2, cardY + 230);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#15803D';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('मेरा आधार, मेरी पहचान', cardFrontX + cardW / 2, cardY + 270);
    ctx.textAlign = 'left';

    drawScissorCutLine(ctx, cardBackX, cardY, cardW, cardH);
    drawRoundedRect(ctx, cardBackX, cardY, cardW, cardH, 12);
    ctx.fillStyle = '#FFFDF8';
    ctx.fill();
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#EA580C';
    ctx.fillRect(cardBackX, cardY, cardW, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('भारतीय विशिष्ट पहचान प्राधिकरण / UIDAI', cardBackX + 20, cardY + 23);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('पता / Address:', cardBackX + 20, cardY + 68);
    ctx.font = '10px Inter, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('आत्मज: रमेश पटेल, फ्लैट ४०२, सनशाइन हाइट्स,', cardBackX + 20, cardY + 90);
    ctx.fillText('सेक्टर १८, गांधीनगर, गुजरात - ३८२०१८', cardBackX + 20, cardY + 110);
    ctx.fillText('D/O: Ramesh Patel, Flat 402, Sunshine Heights,', cardBackX + 20, cardY + 138);
    ctx.fillText('Sector 18, Gandhinagar, Gujarat - 382018', cardBackX + 20, cardY + 158);

    drawMockQRCode(ctx, cardBackX + cardW - 130, cardY + 54, 110);

    ctx.fillStyle = '#DC2626';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('5489  2104  8912', cardBackX + cardW / 2, cardY + 230);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#475569';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('हेल्पलाइन: 1947 | help@uidai.gov.in | www.uidai.gov.in', cardBackX + cardW / 2, cardY + 280);
    ctx.textAlign = 'left';

    return canvas;
  }

  function createSampleVoterCanvas() {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    const cardW = 540;
    const cardH = 340;
    const cardY = 80;
    const cardFrontX = 65;
    const cardBackX = 635;

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✂ --- Cut along dotted lines below to extract your physical Voter Card (Top Portion) --- ✂', W / 2, 58);
    ctx.textAlign = 'left';

    drawScissorCutLine(ctx, cardFrontX, cardY, cardW, cardH);
    drawRoundedRect(ctx, cardFrontX, cardY, cardW, cardH, 12);
    ctx.fillStyle = '#F0FDF4';
    ctx.fill();
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#15803D';
    ctx.fillRect(cardFrontX, cardY, cardW, 36);
    drawEmblem(ctx, cardFrontX + 24, cardY + 18, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('ELECTION COMMISSION OF INDIA', cardFrontX + 50, cardY + 23);

    drawMockPhoto(ctx, cardFrontX + 20, cardY + 54, 85, 105, '#FFFFFF', '#334155');

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('EPIC NO: ZXC9876543', cardFrontX + 125, cardY + 70);
    ctx.font = '11px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('नाम / Name: ANITA VERMA', cardFrontX + 125, cardY + 98);
    ctx.fillText("पिता/पति का नाम: SUNIL VERMA", cardFrontX + 125, cardY + 122);
    ctx.fillText('लिंग / Gender: FEMALE', cardFrontX + 125, cardY + 146);
    ctx.fillText('DOB: 08/11/1988', cardFrontX + 125, cardY + 170);

    ctx.fillStyle = '#FDE047';
    ctx.fillRect(cardFrontX + cardW - 75, cardY + 54, 55, 55);
    ctx.strokeStyle = '#CA8A04';
    ctx.strokeRect(cardFrontX + cardW - 75, cardY + 54, 55, 55);
    ctx.fillStyle = '#854D0E';
    ctx.font = '8px Inter, sans-serif';
    ctx.fillText('ECI HOLO', cardFrontX + cardW - 70, cardY + 85);

    drawMockQRCode(ctx, cardFrontX + cardW - 100, cardY + 150, 80);

    drawScissorCutLine(ctx, cardBackX, cardY, cardW, cardH);
    drawRoundedRect(ctx, cardBackX, cardY, cardW, cardH, 12);
    ctx.fillStyle = '#F0FDF4';
    ctx.fill();
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#15803D';
    ctx.fillRect(cardBackX, cardY, cardW, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('ELECTOR DETAILS / पता विवरण', cardBackX + 20, cardY + 23);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('पता / Address:', cardBackX + 20, cardY + 68);
    ctx.font = '10px Inter, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('Flat 10B, Sea Breeze Apartments, Worli Sea Face,', cardBackX + 20, cardY + 90);
    ctx.fillText('Mumbai, Maharashtra - 400018', cardBackX + 20, cardY + 110);
    ctx.fillText('Assembly Constituency: 182 - Worli', cardBackX + 20, cardY + 135);
    ctx.fillText('Part No. & Name: 45 - Municipal School', cardBackX + 20, cardY + 155);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'italic 11px serif';
    ctx.fillText('S. K. Kulkarni', cardBackX + 380, cardY + 220);
    ctx.fillStyle = '#64748B';
    ctx.font = '9px Inter, sans-serif';
    ctx.fillText('Electoral Registration Officer', cardBackX + 350, cardY + 238);

    const lowerStartY = 480;

    ctx.fillStyle = '#16A34A';
    ctx.fillRect(60, lowerStartY, W - 120, 6);

    drawEmblem(ctx, 120, lowerStartY + 45, 34);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px Inter, sans-serif';
    ctx.fillText('भारत निर्वाचन आयोग / ELECTION COMMISSION OF INDIA', 160, lowerStartY + 38);
    ctx.font = '14px Inter, sans-serif';
    ctx.fillStyle = '#15803D';
    ctx.fillText('e-EPIC (Electronic Electoral Photo Identity Card) Details & Instructions', 160, lowerStartY + 58);

    ctx.fillStyle = '#F0FDF4';
    ctx.strokeStyle = '#BBF7D0';
    ctx.lineWidth = 1;
    ctx.fillRect(60, lowerStartY + 80, W - 120, 140);
    ctx.strokeRect(60, lowerStartY + 80, W - 120, 140);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText('EPIC Number: ZXC9876543', 80, lowerStartY + 115);
    ctx.font = '12px Inter, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('Elector Name: ANITA VERMA', 80, lowerStartY + 145);
    ctx.fillText('State: MAHARASHTRA | AC: 182-WORLI | Polling Station: 45 - Municipal School', 80, lowerStartY + 175);
    ctx.fillText('Form Reference No: ECI-EPIC-2026-9938102', 80, lowerStartY + 200);

    ctx.fillStyle = '#64748B';
    ctx.font = '11px Inter, sans-serif';
    for (let i = 0; i < 20; i++) {
      ctx.fillText(
        `• Note ${i + 1}: e-EPIC is an authentic document under Section 20A of the Representation of the People Act, 1950.`,
        80,
        lowerStartY + 260 + i * 26
      );
    }

    return canvas;
  }

  function createSampleSingleCardCanvas(docType = 'pan') {
    const W = 856;
    const H = 540;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    const cardW = 820;
    const cardH = Math.round(cardW / 1.5858);
    const cardX = Math.round((W - cardW) / 2);
    const cardY = Math.round((H - cardH) / 2);

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(cardX, cardY, cardW, 46);
    drawEmblem(ctx, cardX + 36, cardY + 23, 18);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText('INCOME TAX DEPARTMENT / भारत सरकार', cardX + 64, cardY + 28);

    drawMockPhoto(ctx, cardX + 28, cardY + 68, 120, 150, '#E2E8F0', '#334155');

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('Name: SUNIL KUMAR', cardX + 175, cardY + 88);
    ctx.fillText("Father's Name: SURESH KUMAR", cardX + 175, cardY + 120);
    ctx.fillText('Date of Birth: 01/01/1988', cardX + 175, cardY + 152);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('Permanent Account Number (PAN):', cardX + 175, cardY + 195);
    ctx.font = 'bold 22px monospace';
    ctx.fillText('BKZPK9876Q', cardX + 175, cardY + 225);

    drawMockQRCode(ctx, cardX + cardW - 145, cardY + 68, 120);

    return canvas;
  }

  function createSampleAyushmanCanvas(side = 'front') {
    const W = 1280;
    const H = 646;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    if (side === 'back') {
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, W - 8, H - 8);

      ctx.fillStyle = '#EA580C';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AYUSHMAN BHARAT - HEALTH ASSURANCE CARD', W / 2, 68);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#334155';
      ctx.font = '18px Inter, sans-serif';
      ctx.fillText('1. Cashless hospitalization cover up to Rs. 5 Lakhs per family per year.', 54, 150);
      ctx.fillText('2. Valid at any empanelled public or private hospital across India.', 54, 240);
      ctx.fillText('3. Beneficiary is not required to pay any extra charge at empanelled hospitals.', 54, 330);

      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 485);
      ctx.lineTo(W - 40, 485);
      ctx.stroke();

      drawMockQRCode(ctx, W / 2 - 58, 504, 116);
      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 18px Inter, sans-serif';
      ctx.fillText('Download Ayushman App', 54, 555);
      ctx.fillStyle = '#EA580C';
      ctx.fillText('Helpline: 14555 / 1800-11-4477 | pmjay.gov.in', W - 490, 555);
      return canvas;
    }

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, W, 118);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px Inter, sans-serif';
    ctx.fillText('National Health Authority', 36, 48);
    ctx.font = 'bold 28px Inter, sans-serif';
    ctx.fillText('AYUSHMAN BHARAT PM-JAY CARD', W - 520, 72);

    drawMockPhoto(ctx, 44, 160, 210, 245, '#E2E8F0', '#334155');

    ctx.fillStyle = '#B45309';
    ctx.font = 'bold 24px Inter, sans-serif';
    ctx.fillText('NAME :', 310, 200);
    ctx.fillText('YOB : 2004', 310, 275);
    ctx.fillText('GENDER : M', 850, 275);
    ctx.fillText('DISTRICT : BIRBHUM', 310, 345);
    ctx.fillText('ABHA NO : 91-1514-0000-1234', 44, 470);
    ctx.fillText('PM-JAY ID : P9X4K2M8L', 780, 470);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.fillText('ARJUN SHARMA', 415, 200);

    drawMockQRCode(ctx, W - 200, 295, 150);

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 512, W, H - 512);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AYUSHMAN BHARAT PRADHAN MANTRI JAN AROGYA YOJANA (AB PM-JAY)', W / 2, 588);
    ctx.textAlign = 'left';

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  return {
    createSamplePanCanvas,
    createSampleAadhaarCanvas,
    createSampleVoterCanvas,
    createSampleAyushmanCanvas,
    createSampleSingleCardCanvas,
    canvasToBlob
  };
})();
