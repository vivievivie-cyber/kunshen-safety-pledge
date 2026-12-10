/* One-page A4 PDF based on the sanitized source form. No third-party runtime. */
(function () {
  const W = 1191, H = 1684, SCALE = 2, PT_W = 595.2756, PT_H = 841.8898;
  // [解析度 v2] 畫布以 SCALE 倍繪製（2382×3368，約 288 DPI），填入文字與簽名清晰；
  // 底稿 pledge-template.png 本身為 1191×1684，放大後不會更清晰，整頁要再銳利需換高解析底稿。
  const template = new Image();
  template.src = './pledge-template.png';

  function loaded() {
    if (template.complete && template.naturalWidth) return Promise.resolve();
    return new Promise((resolve, reject) => {
      template.onload = resolve;
      template.onerror = () => reject(new Error('無法載入承諾書底稿，請檢查網路後重試。'));
    });
  }
  function field(ctx, value, x0, x1, y, size) {
    const text = String(value);
    const max = (x1 - x0 - 6) * 2;
    let fontSize = size * 2;
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    do {
      ctx.font = `${fontSize}px "PingFang TC", "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif`;
      if (ctx.measureText(text).width <= max) break;
      fontSize -= 1;
    } while (fontSize >= 14);
    if (ctx.measureText(text).width > max) throw new Error('資料過長，無法放進原表格：' + text.slice(0, 12));
    ctx.fillText(text, (x0 + x1), y * 2);
  }
  function signature(ctx, source) {
    const imageData = source.getContext('2d').getImageData(0, 0, source.width, source.height);
    let minX = source.width, minY = source.height, maxX = -1, maxY = -1;
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        if (imageData.data[(y * source.width + x) * 4 + 3] > 40) {
          minX = Math.min(minX, x); minY = Math.min(minY, y);
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
        }
      }
    }
    if (maxX < minX || maxY < minY) throw new Error('請先完成手寫簽名。');
    const width = maxX - minX + 1, height = maxY - minY + 1;
    const scale = Math.min(130 / width, 105 / height);
    const dw = width * scale, dh = height * scale;
    ctx.drawImage(source, minX, minY, width, height, 2 * 493 - dw / 2, 2 * 773 - dh, dw, dh);
  }
  function bytes(s) { return new TextEncoder().encode(s); }
  function join(arrays) {
    const result = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0));
    let offset = 0;
    arrays.forEach(a => { result.set(a, offset); offset += a.length; });
    return result;
  }
  function pdfFromJpeg(dataUrl) {
    const binary = atob(dataUrl.split(',')[1]);
    const jpeg = Uint8Array.from(binary, c => c.charCodeAt(0));
    const chunks = [bytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
    const offsets = [0];
    let length = chunks[0].length;
    function addObject(id, content) {
      offsets[id] = length;
      const data = bytes(id + ' 0 obj\n' + content + '\nendobj\n');
      chunks.push(data); length += data.length;
    }
    addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
    addObject(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    addObject(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PT_W} ${PT_H}] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>`);
    const stream = `q\n${PT_W} 0 0 ${PT_H} 0 0 cm\n/Im1 Do\nQ\n`;
    addObject(4, `<< /Length ${bytes(stream).length} >>\nstream\n${stream}endstream`);
    offsets[5] = length;
    const prefix = bytes(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W * SCALE} /Height ${H * SCALE} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
    const suffix = bytes('\nendstream\nendobj\n');
    chunks.push(prefix, jpeg, suffix); length += prefix.length + jpeg.length + suffix.length;
    const xref = length;
    let index = 'xref\n0 6\n0000000000 65535 f \n';
    for (let i = 1; i <= 5; i++) index += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    chunks.push(bytes(index + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
    return new Blob(chunks, {type: 'application/pdf'});
  }
  window.createPledgePDF = async function (data, signatureCanvas) {
    await loaded();
    const page = document.createElement('canvas');
    page.width = W * SCALE; page.height = H * SCALE;
    const ctx = page.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.drawImage(template, 0, 0, W, H);
    field(ctx, data.company, 130.7, 225.3, 136.3, 10.3);
    field(ctx, data.jobTitle, 283.8, 368.8, 136.3, 10.3);
    field(ctx, data.name, 441.3, 535.7, 136.3, 10.3);
    field(ctx, data.idNumber, 130.7, 282.8, 154.4, 10.3);
    const now = new Date();
    field(ctx, `${now.getFullYear()} 年 ${now.getMonth()+1} 月 ${now.getDate()} 日`, 369.7, 535.7, 154.4, 10.3);
    field(ctx, data.bloodType, 130.7, 225.3, 172.5, 10.3);
    const [year, month, day] = data.birthday.split('-');
    field(ctx, `${year} 年 ${Number(month)} 月 ${Number(day)} 日`, 261.4, 368.7, 172.5, 9.2);
    field(ctx, data.phone, 441.3, 535.7, 172.5, 10.3);
    signature(ctx, signatureCanvas);
    return { preview: page.toDataURL('image/png'), blob: pdfFromJpeg(page.toDataURL('image/jpeg', 0.91)) };
  };
})();
