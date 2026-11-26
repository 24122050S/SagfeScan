export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_RETRIES = 2;

export class ScanCancelledError extends Error {
  readonly isCancelled = true;
  constructor(message = "Đã hủy lượt quét theo yêu cầu.") {
    super(message);
    this.name = "ScanCancelledError";
  }
}

export class ScanTimeoutError extends Error {
  readonly isTimeout = true;
  constructor(
    message = "Kết nối mạng quá chậm (quá 15 giây). Vui lòng kiểm tra sóng 4G/Wi-Fi rồi thử lại."
  ) {
    super(message);
    this.name = "ScanTimeoutError";
  }
}

export function isScanCancelledError(err: unknown): err is ScanCancelledError {
  return (
    err instanceof ScanCancelledError ||
    (typeof err === "object" &&
      err !== null &&
      "isCancelled" in err &&
      (err as { isCancelled?: boolean }).isCancelled === true)
  );
}

function sleepWithAbort(ms: number, externalSignal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (externalSignal?.aborted) {
      reject(new ScanCancelledError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ScanCancelledError());
    };
    const timer = setTimeout(() => {
      externalSignal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    externalSignal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isRetryableStatus(status: number): boolean {
  return (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

export interface ResilientFetchOptions {
  url: string;
  init: RequestInit;
  timeoutMs?: number;
  maxRetries?: number;
  externalSignal?: AbortSignal;
  onRetry?: (attempt: number, maxAttempts: number, reason: string) => void;
}

/**
 * Thực thi fetch có:
 * 1. Ngắt đúng hạn (Timeout mặc định 15 giây / lần thử)
 * 2. Hủy tức thì khi người dùng bấm nút "Hủy quét" (externalSignal)
 * 3. Tự động thử lại có giãn cách (Exponential Backoff + Jitter) khi sóng chập chờn hoặc lỗi 429/5xx
 */
export async function fetchWithTimeoutAndRetry({
  url,
  init,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
  maxRetries = DEFAULT_MAX_RETRIES,
  externalSignal,
  onRetry,
}: ResilientFetchOptions): Promise<Response> {
  const totalAttempts = maxRetries + 1;

  for (let attempt = 1; attempt <= totalAttempts; attempt++) {
    if (externalSignal?.aborted) {
      throw new ScanCancelledError();
    }

    const attemptController = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => {
      attemptController.abort();
    };
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

    const timeoutId = setTimeout(() => {
      timedOut = true;
      attemptController.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: attemptController.signal,
      });

      if (!response.ok && isRetryableStatus(response.status) && attempt < totalAttempts) {
        const reason =
          response.status === 429
            ? "Máy chủ AI đang bận"
            : `Lỗi kết nối tạm thời (${response.status})`;
        onRetry?.(attempt + 1, totalAttempts, reason);
        const backoffMs = 850 * Math.pow(1.9, attempt - 1) + Math.floor(Math.random() * 250);
        await sleepWithAbort(backoffMs, externalSignal);
        continue;
      }

      return response;
    } catch (err) {
      if (externalSignal?.aborted || isScanCancelledError(err)) {
        throw new ScanCancelledError();
      }

      if (timedOut) {
        if (attempt < totalAttempts) {
          onRetry?.(attempt + 1, totalAttempts, "Phản hồi quá 15s");
          const backoffMs = 700 * attempt;
          await sleepWithAbort(backoffMs, externalSignal);
          continue;
        }
        throw new ScanTimeoutError();
      }

      // Lỗi rớt gói mạng tạm thời (TypeError: Network request failed)
      if (attempt < totalAttempts) {
        onRetry?.(attempt + 1, totalAttempts, "Sóng mạng chập chờn");
        const backoffMs = 900 * Math.pow(1.8, attempt - 1) + Math.floor(Math.random() * 250);
        await sleepWithAbort(backoffMs, externalSignal);
        continue;
      }

      throw new Error(
        "Không có kết nối Internet ổn định. Bạn vẫn có thể mở tab Lịch Sử để xem lại 20 lần quét gần nhất ngoại tuyến!"
      );
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }

  throw new ScanTimeoutError();
}
