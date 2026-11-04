import { Page, Locator } from '@playwright/test';
import { env } from '../config/env.js';

export abstract class BasePage {
  constructor(protected page: Page) {}

  public async navigate(path = ''): Promise<void> {
    const target = path.startsWith('http') ? path : `${env.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    await this.page.goto(target, { waitUntil: 'domcontentloaded' });
  }

  public async waitForUrl(urlOrPattern: string | RegExp): Promise<void> {
    await this.page.waitForURL(urlOrPattern);
  }

  public getToast(): Locator {
    return this.page.locator('[role="alert"], .Toastify__toast, [data-radix-collection-item]');
  }
}
