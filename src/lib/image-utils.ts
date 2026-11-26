import { ImageQualityReport } from "@/types/safescan";
import { DemoProductSample } from "@/lib/presets";

export interface ProcessedImageResult {
  optimizedDataUrl: string;
  base64Data: string;
  mimeType: string;
  thumbnailDataUrl: string;
  quality: ImageQualityReport;
}

/**
 * Ước lượng độ sắc nét bằng phương sai toán tử Laplacian trên ảnh xám thu nhỏ.
 * Điểm quá thấp (< 18) hoặc độ phân giải quá bé (< 220px) gợi ý ảnh bị rung/mờ mạnh.
 */
function measureSharpness(canvas: HTMLCanvasElement): number {
  const sampleSize = 180;
  const temp = document.createElement("canvas");
  const ratio = Math.min(sampleSize / canvas.width, sampleSize / canvas.height, 1);
  const w = Math.max(16, Math.round(canvas.width * ratio));
  const h = Math.max(16, Math.round(canvas.height * ratio));
  temp.width = w;
  temp.height = h;

  const ctx = temp.getContext("2d");
  if (!ctx) return 100;
  ctx.drawImage(canvas, 0, 0, w, h);

  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const center = gray[y * w + x];
      const lap =
        gray[(y - 1) * w + x] +
        gray[(y + 1) * w + x] +
        gray[y * w + (x - 1)] +
        gray[y * w + (x + 1)] -
        4 * center;
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 100;
  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể đọc định dạng file ảnh này."));
    img.src = src;
  });
}

export async function processCapturedImage(
  fileOrDataUrl: File | string
): Promise<ProcessedImageResult> {
  const rawUrl =
    typeof fileOrDataUrl === "string"
      ? fileOrDataUrl
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Lỗi khi tải file ảnh."));
          reader.readAsDataURL(fileOrDataUrl);
        });

  const img = await loadImageElement(rawUrl);

  // Nén ảnh tối đa 1280px để gửi Gemini Vision nhanh dưới 3 giây nhưng vẫn giữ nét chữ INCI nhỏ
  const maxDim = 1280;
  const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const mainCanvas = document.createElement("canvas");
  mainCanvas.width = targetW;
  mainCanvas.height = targetH;
  const mainCtx = mainCanvas.getContext("2d");
  if (!mainCtx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh Canvas.");
  mainCtx.fillStyle = "#ffffff";
  mainCtx.fillRect(0, 0, targetW, targetH);
  mainCtx.drawImage(img, 0, 0, targetW, targetH);

  const sharpnessScore = Math.round(measureSharpness(mainCanvas));
  const isLikelyBlurry =
    sharpnessScore < 16 || img.width < 200 || img.height < 140;

  const mimeType = "image/jpeg";
  const optimizedDataUrl = mainCanvas.toDataURL(mimeType, 0.84);
  const base64Data = optimizedDataUrl.split(",")[1] || "";

  // Tạo ảnh thu nhỏ <= 300px nhẹ (~15KB) để lưu 20 lịch sử offline trong localStorage
  const thumbMax = 300;
  const thumbScale = Math.min(thumbMax / targetW, thumbMax / targetH, 1);
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = Math.max(1, Math.round(targetW * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(targetH * thumbScale));
  const thumbCtx = thumbCanvas.getContext("2d");
  if (thumbCtx) {
    thumbCtx.drawImage(
      mainCanvas,
      0,
      0,
      thumbCanvas.width,
      thumbCanvas.height
    );
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.65);

  return {
    optimizedDataUrl,
    base64Data,
    mimeType,
    thumbnailDataUrl,
    quality: {
      isLikelyBlurry,
      sharpnessScore,
      width: img.width,
      height: img.height,
    },
  };
}

/**
 * Tạo ảnh nhãn bao bì sản phẩm sắc nét bằng Canvas cho bộ Nhãn Mẫu (Demo),
 * có thể gửi thẳng lên Gemini Vision thật hoặc chạy bộ phân tích Demo offline.
 */
export function renderDemoSampleLabelDataUrl(sample: DemoProductSample): string {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 620;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Nền bao bì
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Khung nhãn
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(36, 36, 828, 548, 24);
  ctx.fill();
  ctx.stroke();

  // Dải tiêu đề thương hiệu
  ctx.fillStyle = sample.accentColor;
  ctx.beginPath();
  ctx.roundRect(36, 36, 828, 128, [24, 24, 0, 0]);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("SAFESCAN DEMO PRODUCT LABEL", 72, 82);

  ctx.font = "bold 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(sample.title, 72, 128);

  // Loại sản phẩm
  ctx.fillStyle = "#475569";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Phân loại: ${sample.category}`, 72, 210);

  // Đường kẻ ngang
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, 232);
  ctx.lineTo(828, 232);
  ctx.stroke();

  // Bảng thành phần in rõ như vỏ hộp thật (để Gemini Vision OCR đọc chính xác 100%)
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 23px system-ui, -apple-system, sans-serif";
  ctx.fillText("BẢNG THÀNH PHẦN CHI TIẾT / INGREDIENTS:", 72, 276);

  ctx.fillStyle = "#1e293b";
  ctx.font = "24px system-ui, -apple-system, sans-serif";
  const words = sample.ingredientsText.split(" ");
  let line = "";
  let y = 324;
  const maxWidth = 750;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth) {
      ctx.fillText(line, 72, y);
      line = word;
      y += 38;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, 72, y);

  // Dòng lưu ý bao bì
  ctx.fillStyle = "#64748b";
  ctx.font = "18px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    "Bảo quản nơi khô ráo, thoáng mát. Đọc kỹ thành phần trước khi sử dụng.",
    72,
    540
  );

  return canvas.toDataURL("image/jpeg", 0.92);
}
