import React from "react";
import { ShieldAlert, PhoneCall, HeartPulse } from "lucide-react";

interface BilingualEntry {
  vi: string;
  en: string;
}

interface DecodedPassport {
  n: string;
  av?: string;
  ph?: string;
  al?: BilingualEntry[];
  cd?: BilingualEntry[];
}

function decodeBase64UrlUtf8(input: string): DecodedPassport | null {
  try {
    const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "===".slice((base64.length + 3) % 4);
    const json = Buffer.from(padded, "base64").toString("utf-8");
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === "object" && parsed.n) {
      return parsed as DecodedPassport;
    }
    return null;
  } catch {
    return null;
  }
}

export default async function PassportViewerPage({
  searchParams,
}: {
  searchParams: Promise<{ d?: string }>;
}) {
  const params = await searchParams;
  const decoded = params?.d ? decodeBase64UrlUtf8(params.d) : null;

  if (!decoded) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-slate-100 p-4">
        <div className="max-w-md w-full rounded-3xl bg-white p-6 shadow-md border border-slate-200 text-center space-y-2">
          <h1 className="text-lg font-extrabold text-slate-900">
            Hộ Chiếu Dị Ứng SafeScan AI
          </h1>
          <p className="text-sm text-slate-600">
            Đường dẫn chưa có dữ liệu hồ sơ hoặc bị cắt ngắn. Vui lòng mở lại link đầy đủ được chia sẻ từ ứng dụng SafeScan AI.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-slate-100 py-8 px-4 flex justify-center items-start">
      <div className="w-full max-w-lg rounded-3xl bg-white overflow-hidden border-2 border-rose-600 shadow-xl">
        <div className="bg-rose-600 px-6 py-4 text-white flex items-center justify-between">
          <div>
            <p className="text-sm font-black tracking-wide uppercase">
              ALLERGY & MEDICAL SAFETY PASSPORT
            </p>
            <p className="text-xs text-rose-100 mt-0.5">
              Hộ Chiếu Cảnh Báo Dị Ứng Song Ngữ Việt – Anh • SafeScan AI
            </p>
          </div>
          <ShieldAlert className="h-8 w-8 shrink-0" />
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
            <div className="h-14 w-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-3xl">
              {decoded.av || "🧑"}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Họ tên / Full Name
              </p>
              <h1 className="text-xl font-black text-slate-900">{decoded.n}</h1>
              {decoded.ph && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-700">
                  <PhoneCall className="h-3.5 w-3.5" />
                  SOS / Khẩn cấp: {decoded.ph}
                </p>
              )}
            </div>
          </div>

          <section className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wide text-rose-900">
              ⛔ Dị Ứng Cần Tránh Tuyệt Đối / Strictly Avoid:
            </h2>
            {!decoded.al || decoded.al.length === 0 ? (
              <p className="text-sm text-slate-600">
                Chưa ghi nhận dị ứng đặc hiệu / None listed
              </p>
            ) : (
              <div className="space-y-2.5">
                {decoded.al.map((item, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <p className="text-sm font-extrabold text-rose-950">
                      🇻🇳 {item.vi}
                    </p>
                    <p className="text-xs font-semibold text-rose-800">
                      🇬🇧 {item.en}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {decoded.cd && decoded.cd.length > 0 && (
            <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wide text-amber-900 flex items-center gap-1.5">
                <HeartPulse className="h-4 w-4" />
                Tình Trạng Sức Khỏe & Lưu Ý / Medical Notes:
              </h2>
              <div className="space-y-2">
                {decoded.cd.map((item, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <p className="text-sm font-bold text-amber-950">
                      • {item.vi}
                    </p>
                    <p className="text-xs font-medium text-amber-800 pl-3">
                      {item.en}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <p className="text-[11px] text-center text-slate-400 pt-1">
            Thẻ này được tạo từ hồ sơ cá nhân trên ứng dụng SafeScan AI để hỗ trợ trường học, người chăm sóc và nhà hàng phòng ngừa dị ứng.
          </p>
        </div>
      </div>
    </main>
  );
}
