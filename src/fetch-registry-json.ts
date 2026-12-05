const maxRegistryResponseBytes = 10 * 1024 * 1024;
const registryRequestTimeoutMs = 10_000;

export interface FetchedRegistryJson<T> {
  raw: string;
  value: T;
}

export async function fetchRegistryBytes(
  url: string,
  maxBytes = maxRegistryResponseBytes
): Promise<Buffer> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, registryRequestTimeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      controller.abort();
      throw new Error(`HTTP ${response.status} from ${url}`);
    }

    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      controller.abort();
      throw new Error(
        `Registry response from ${url} exceeds ${maxBytes / 1024 / 1024} MiB`
      );
    }

    if (!response.body) {
      throw new Error(`Registry response from ${url} has no body`);
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let responseBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        responseBytes += value.byteLength;
        if (responseBytes > maxBytes) {
          controller.abort();
          throw new Error(
            `Registry response from ${url} exceeds ${maxBytes / 1024 / 1024} MiB`
          );
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    return Buffer.concat(chunks);
  } catch (error) {
    if (timedOut) {
      throw new Error(`Registry request timed out after 10 seconds: ${url}`, {
        cause: error,
      });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchRegistryJsonWithRaw<T>(
  url: string,
  maxBytes = maxRegistryResponseBytes
): Promise<FetchedRegistryJson<T>> {
  const raw = (await fetchRegistryBytes(url, maxBytes)).toString("utf8");
  return { raw, value: JSON.parse(raw) as T };
}

export async function fetchRegistryJson<T>(
  url: string,
  maxBytes = maxRegistryResponseBytes
): Promise<T> {
  return (await fetchRegistryJsonWithRaw<T>(url, maxBytes)).value;
}
