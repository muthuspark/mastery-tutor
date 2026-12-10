import { expect, test } from '@playwright/test';

test('shows a preparation failure after pending data and retries through the recovery endpoint', async ({ page }) => {
  const chapter = { id: 'recovery-chapter', idx: 0, title: 'Conditioning', status: 'passed' };
  let reads = 0;
  let retries = 0;
  await page.route('**/api/courses/recovery-course', route => route.fulfill({ json: { course: { topic: 'Conditional Probability', qualityPolicyVersion: 1 }, chapters: [chapter] } }));
  await page.route('**/api/chapters/recovery-chapter/quiz/retry', route => { retries++; return route.fulfill({ status: 202, json: { status: 'generating' } }); });
  await page.route('**/api/chapters/recovery-chapter/quiz', route => {
    reads++;
    if (reads === 1) return route.fulfill({ status: 202, json: { status: 'generating' } });
    if (!retries) return route.fulfill({ status: 503, json: { error: { code: 'generation_failed', message: 'We could not prepare a reliable quiz. Please try again.', retryable: true } } });
    return route.fulfill({ json: { assessmentId: 'recovered', questions: [{ id: 'fresh', type: 'mcq', prompt: 'A fresh probability problem', options: ['0.1', '0.2', '0.3', '0.4'], isReview: false }] } });
  });
  await page.goto('/course/recovery-course/ch/0/quiz');
  await expect(page.getByRole('heading', { name: 'Could not load QnA', exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('reliable quiz');
  await expect(page.getByRole('heading', { name: 'QnA still preparing', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A fresh probability problem', exact: true })).toBeVisible();
  expect(retries).toBe(1);
});
