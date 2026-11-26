import { NextRequest, NextResponse } from "next/server";
import {
  callGeminiMenuVision,
  callGeminiPillVision,
  callGeminiVision,
  DEFAULT_GEMINI_MODEL,
} from "@/lib/gemini-service";
import { UserProfile } from "@/types/safescan";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// Bộ giới hạn tần suất (Rate Limiting): tối đa 20 yêu cầu / phút / địa chỉ IP chống lạm dụng quota
const ipWindowMap = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 20;
const MAX_BASE64_LENGTH = 7_000_000; // ~5MB ảnh sau nén

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (ipWindowMap.size > 2000) {
    for (const [k, v] of ipWindowMap.entries()) {
      if (v.resetAt <= now) ipWindowMap.delete(k);
    }
  }

  const record = ipWindowMap.get(ip);
  if (!record || record.resetAt <= now) {
    ipWindowMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (record.count >= MAX_REQ_PER_WINDOW) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }

  record.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const hasServerKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const defaultModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return NextResponse.json(
    {
      hasServerKey,
      defaultModel,
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const forwarded = req.headers.get("x-forwarded-for");
  const clientIp = forwarded ? forwarded.split(",")[0].trim() : "local-client";

  const rateCheck = checkRateLimit(clientIp);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Bạn đang gửi quá nhanh. Vui lòng đợi ${rateCheck.retryAfterSec} giây rồi quét tiếp.`,
      },
      { status: 429, headers: CORS_HEADERS }
    );
  }

  try {
    const body = await req.json();
    const {
      taskType = "label",
      base64Data,
      extraBase64Images,
      mimeType = "image/jpeg",
      profiles,
      apiKey: clientApiKey,
      model: clientModel,
    } = body as {
      taskType?: "label" | "menu" | "pill";
      base64Data?: string;
      extraBase64Images?: string[];
      mimeType?: string;
      profiles?: UserProfile[];
      apiKey?: string;
      model?: string;
    };

    const resolvedKey =
      clientApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";

    if (!resolvedKey) {
      return NextResponse.json(
        {
          error:
            "Máy chủ chưa cấu hình GEMINI_API_KEY và thiết bị chưa nhập khóa cá nhân.",
          missingKey: true,
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (!base64Data || typeof base64Data !== "string") {
      return NextResponse.json(
        { error: "Thiếu dữ liệu hình ảnh để phân tích." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (base64Data.length > MAX_BASE64_LENGTH) {
      return NextResponse.json(
        { error: "Kích thước ảnh vượt quá giới hạn an toàn (5MB)." },
        { status: 413, headers: CORS_HEADERS }
      );
    }

    if (!Array.isArray(profiles) || profiles.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 1 hồ sơ sức khỏe để đối chiếu." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const resolvedModel =
      clientModel?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      DEFAULT_GEMINI_MODEL;

    if (taskType === "pill") {
      const pillRaw = await callGeminiPillVision({
        apiKey: resolvedKey,
        model: resolvedModel,
        base64Data,
        mimeType,
      });
      return NextResponse.json(
        {
          ...pillRaw,
          duration_ms: Date.now() - startedAt,
        },
        { headers: CORS_HEADERS }
      );
    }

    if (taskType === "menu") {
      const menuRaw = await callGeminiMenuVision({
        apiKey: resolvedKey,
        model: resolvedModel,
        base64Data,
        mimeType,
        profiles: profiles.slice(0, 10),
      });
      return NextResponse.json(
        {
          ...menuRaw,
          duration_ms: Date.now() - startedAt,
        },
        { headers: CORS_HEADERS }
      );
    }

    const safeExtraFrames = Array.isArray(extraBase64Images)
      ? extraBase64Images
        .filter(
          (img): img is string =>
            typeof img === "string" && img.length > 0 && img.length <= MAX_BASE64_LENGTH
        )
        .slice(0, 3)
      : [];

    const analysis = await callGeminiVision({
      apiKey: resolvedKey,
      model: resolvedModel,
      base64Data,
      extraBase64Images: safeExtraFrames,
      mimeType,
      profiles: profiles.slice(0, 10),
    });

    return NextResponse.json(
      {
        ...analysis,
        duration_ms: Date.now() - startedAt,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Đã xảy ra lỗi không xác định khi phân tích nhãn sản phẩm.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
