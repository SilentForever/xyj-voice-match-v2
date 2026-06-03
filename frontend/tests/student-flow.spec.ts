import { test, expect } from '@playwright/test';

test.describe('学生流程', () => {
  test('应该显示参考文本、允许点击开始、最后展示角色卡片', async ({ page, context }) => {
    // Mock getUserMedia 和 mock 分析请求
    await context.addInitScript(() => {
      (navigator as any).mediaDevices.getUserMedia = async () => {
        // 返回一个假的 stream
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const dest = ctx.createMediaStreamDestination();
        return dest.stream;
      };
    });

    await page.route('http://127.0.0.1:8000/api/analyze', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          features: ['响度中', '音调中', '音色柔和', '音色圆润', '音色沉稳', '音色字正腔圆'],
          scores: [
            { role_id: 2, name_cn: '唐僧', name_en: 'Tangseng', jaccard: 0.5, intersection: ['音色柔和', '音色圆润', '音色沉稳', '音色字正腔圆'], union: ['响度中', '响度小', '音调中', '音色柔和', '音色圆润', '音色沉稳', '音色字正腔圆'] },
            { role_id: 1, name_cn: '孙悟空', name_en: 'Wukong', jaccard: 0.1, intersection: [], union: ['响度大', '音调高', '音色尖锐', '音色明亮', '音色清脆', '音色穿透力强', '响度中', '音调中'] },
          ],
        }),
      });
    });

    await page.goto('/');

    // 验证参考文本显示
    await expect(page.getByText('春日的风拂过山岗')).toBeVisible();

    // 点击开始
    const startBtn = page.getByRole('button', { name: '请 开 金 口' });
    await expect(startBtn).toBeVisible();
    await startBtn.click();

    // 等待动画和 mock 结果返回，直接跳转 done 状态，通过 mock onRecorded 的 blob 快速验证
    // 由于我们 mock 了 analyze API，所以应该很快显示结果
    await page.waitForSelector('text=你的声音特征', { timeout: 30000 });

    // 验证标签和角色卡片
    await expect(page.getByText('音色柔和')).toBeVisible();
    await expect(page.getByText('唐僧')).toBeVisible();
  });
});