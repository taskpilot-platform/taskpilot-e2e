import { env } from '../config/env.js';

export interface HttpResponse<T = any> {
  status: number;
  ok: boolean;
  data: T;
  headers: Headers;
}

export interface HttpRequestOptions {
  token?: string;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean | undefined>;
  asBuffer?: boolean;
}

export class HttpClient {
  private baseUrl: string;

  constructor(baseUrl: string = env.apiUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);

    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          url.searchParams.append(key, String(val));
        }
      });
    }

    return url.toString();
  }

  private async request<T = any>(
    method: string,
    path: string,
    body?: any,
    options: HttpRequestOptions = {}
  ): Promise<HttpResponse<T>> {
    const url = this.buildUrl(path, options.params);
    const headers = new Headers(options.headers || {});

    if (options.token) {
      headers.set('Authorization', `Bearer ${options.token}`);
    }

    let payload: any = undefined;
    if (body !== undefined) {
      if (body instanceof FormData) {
        payload = body;
        // fetch automatically sets multipart boundary
      } else {
        headers.set('Content-Type', 'application/json');
        payload = JSON.stringify(body);
      }
    }

    let response: Response | undefined;
    let lastError: any;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        response = await fetch(url, {
          method,
          headers,
          body: payload,
        });
        break;
      } catch (err: any) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
    }

    if (!response) {
      throw lastError;
    }

    let data: any = null;
    if (options.asBuffer) {
      data = Buffer.from(await response.arrayBuffer());
    } else {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        try {
          data = await response.json();
        } catch {
          data = null;
        }
      } else {
        data = await response.text();
      }
    }

    return {
      status: response.status,
      ok: response.ok,
      data: data as T,
      headers: response.headers,
    };
  }

  public get<T = any>(path: string, options?: HttpRequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>('GET', path, undefined, options);
  }

  public post<T = any>(path: string, body?: any, options?: HttpRequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>('POST', path, body, options);
  }

  public put<T = any>(path: string, body?: any, options?: HttpRequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>('PUT', path, body, options);
  }

  public patch<T = any>(path: string, body?: any, options?: HttpRequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>('PATCH', path, body, options);
  }

  public delete<T = any>(path: string, options?: HttpRequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>('DELETE', path, undefined, options);
  }
}

export const api = new HttpClient();
