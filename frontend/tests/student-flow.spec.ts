import { test, expect } from '@playwright/test';

test.describe('学生流程（新架构：后端只返回特征，前端本地算 Jaccard）', () => {
  test.beforeEach(async ({ page, context }) => {
    await context.addInitScript(() => {
      (navigator as any).mediaDevices.getUserMedia = async () => {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const dest = ctx.createMediaStreamDestination();
        return dest.stream;
      };
    });
  });

  test('后端返回特征 → 前端获取角色 → 本地 Jaccard → 展示卡片', async ({ page }) => {
    // Mock analyze → 只返回 features（后端新接口）
    await page.route('http://127.0.0.1:8000/api/analyze', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          features: ['响度中', '音调中', '音色柔和', '音色圆润', '音色沉稳', '音色字正腔圆'],
          text_score: 1,
          submission_id: 99,
        }),
      });
    });

    // Mock voices → 前端需要这个来本地算 Jaccard
    await page.route('http://127.0.0.1:8000/api/voices', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 2, name_cn: '唐僧', name_en: 'Tangseng', avatar_url: null, features: ['响度小', '音调中', '音色柔和', '音色圆润', '音色沉稳', '音色字正腔圆'] },
          { id: 1, name_cn: '孙悟空', name_en: 'Wukong', avatar_url: null, features: ['响度大', '音调高', '音色尖锐', '音色明亮', '音色清脆', '音色穿透力强'] },
        ]),
      });
    });

    await page.goto('/');

    // 验证参考文本
    await expect(page.getByText('春日的风拂过山岗')).toBeVisible();

    // 点击开始
    await page.getByRole('button', { name: '请 开 金 口' }).click();

    // 等待结果（前端本地算完 Jaccard 后展示）
    await page.waitForSelector('text=你的声音特征', { timeout: 30000 });

    // 验证 6 个特征标签
    await expect(page.getByText('音色柔和')).toBeVisible();

    // 验证角色卡片出现
    await expect(page.getByText('唐僧').first()).toBeVisible();
  });

  test('后端返回限流错误时显示友好错误提示', async ({ page }) => {
    await page.route('http://127.0.0.1:8000/api/analyze', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ detail: { code: 'rate_limited', message: '60秒内已提交过，请稍候' } }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: '请 开 金 口' }).click();
    await page.waitForSelector('text=60秒内已提交过', { timeout: 15000 });
  });
});