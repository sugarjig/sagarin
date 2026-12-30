const SAGARIN_CFB_URL = 'https://sagarin.com/sports/cfsend.htm';
const DEFAULT_TIMEOUT_MS = 15000;

export interface FetchOptions {
  url?: string;
  timeoutMs?: number;
}

/**
 * Fetches raw HTML content from the Sagarin college football ratings page.
 */
export async function fetchSagarinRawHtml(options: FetchOptions = {}): Promise<string> {
  const url = options.url || SAGARIN_CFB_URL;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SagarinInterface/1.0; +https://github.com/sugarjig/sagarin)',
        'Accept': 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch Sagarin ratings: HTTP status ${response.status} ${response.statusText}`);
    }

    const text = await response.text();
    if (!text || text.trim().length === 0) {
      throw new Error('Received empty response from Sagarin feed');
    }

    return text;
  } catch (error: any) {
    if (error.name === 'AbortError') {
      throw new Error(`Sagarin fetch timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
