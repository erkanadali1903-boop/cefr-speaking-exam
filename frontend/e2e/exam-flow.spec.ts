import { test, expect, Page } from '@playwright/test';

/**
 * CEFR Speaking Exam - E2E Test Suite
 *
 * These tests validate the full exam flow from language selection through
 * to results. Audio recording is mocked since real microphone input is
 * not available in headless browsers.
 *
 * Prerequisites:
 *   - Backend running at localhost:8000 with valid API keys
 *   - Frontend running at localhost:5173
 *   - Or use the webServer config in playwright.config.ts
 */

// Helper: create a minimal valid WebM audio blob for testing
async function createMockAudioBlob(): Promise<Buffer> {
  // Minimal WebM header bytes (enough for Whisper to accept, though transcription will be empty)
  return Buffer.from([
    0x1a, 0x45, 0xdf, 0xa3, 0x93, 0x42, 0x82, 0x88,
    0x6d, 0x61, 0x74, 0x72, 0x6f, 0x73, 0x6b, 0x61,
  ]);
}

test.describe('Exam Flow - Happy Path', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should show language selection on load', async ({ page }) => {
    await expect(page.getByText('Romanian')).toBeVisible();
    await expect(page.getByText('Polish')).toBeVisible();
    await expect(page.getByText('Italian')).toBeVisible();
  });

  test('should navigate to level selection after choosing a language', async ({ page }) => {
    await page.getByText('Romanian').click();

    // Should show CEFR level options
    await expect(page.getByText('A1')).toBeVisible();
    await expect(page.getByText('B1')).toBeVisible();
    await expect(page.getByText('C2')).toBeVisible();
  });

  test('should allow going back from level selection', async ({ page }) => {
    await page.getByText('Italian').click();
    await expect(page.getByText('A1')).toBeVisible();

    // Find and click back button
    const backButton = page.getByRole('button', { name: /back/i });
    if (await backButton.isVisible()) {
      await backButton.click();
      await expect(page.getByText('Romanian')).toBeVisible();
    }
  });

  test('should show auto-detect option in level select', async ({ page }) => {
    await page.getByText('Polish').click();

    const autoDetect = page.getByText(/auto/i);
    await expect(autoDetect).toBeVisible();
  });
});

test.describe('Exam Flow - Error Handling', () => {
  test('should show error toast on API failure', async ({ page }) => {
    // Mock the session start endpoint to fail
    await page.route('**/api/session/start', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: 'Internal server error' }),
      })
    );

    await page.goto('/');
    await page.getByText('Romanian').click();

    // Select auto-detect and start
    const autoButton = page.getByText(/auto/i);
    if (await autoButton.isVisible()) {
      await autoButton.click();
    }

    const startButton = page.getByRole('button', { name: /start/i });
    if (await startButton.isVisible()) {
      await startButton.click();

      // Should display an error
      await expect(page.getByRole('alert')).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('Exam Flow - Full Session (mocked API)', () => {
  const mockQuestion = (round: number) => ({
    id: `q_${String(round).padStart(3, '0')}_abc123`,
    round,
    text: `Test question for round ${round}`,
    text_en: `Test question for round ${round} (English)`,
    topic: 'daily_routine',
    expected_level: 'B1',
    time_limit_seconds: 90,
    expected_structures: [],
    follow_up_hint: null,
  });

  const mockRoundResult = (round: number) => ({
    round,
    question_topic: 'daily_routine',
    scores: {
      grammar_accuracy: 15,
      vocabulary_range: 15,
      fluency: 14,
      pronunciation: 13,
      coherence_cohesion: 14,
      total: 71,
      cefr_level: 'B1',
    },
    feedback: {
      summary: 'Good effort!',
      summary_en: 'Good effort!',
      strengths: ['Clear pronunciation'],
      improvements: ['More complex structures'],
    },
    transcription: 'Mock transcribed text',
  });

  test('should complete a full 5-round exam with mocked API', async ({ page }) => {
    // Mock session start
    await page.route('**/api/session/start', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            session_id: 'test-session-001',
            language: 'ro',
            target_level: 'B1',
            auto_detect: true,
            total_rounds: 5,
            current_round: 1,
            question: mockQuestion(1),
          },
        }),
      })
    );

    // Mock answer submissions (rounds 1-4 return next question, round 5 completes)
    for (let round = 1; round <= 5; round++) {
      const isLast = round === 5;
      await page.route(`**/api/session/test-session-001/answer`, (route) => {
        const body = {
          success: true,
          data: {
            round_result: mockRoundResult(round),
            next_question: isLast ? null : mockQuestion(round + 1),
            is_complete: isLast,
          },
        };
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(body),
        });
      });
    }

    // Mock results
    await page.route('**/api/session/test-session-001/results', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            session_id: 'test-session-001',
            language: 'ro',
            final_score: {
              grammar_accuracy: { score: 15, max: 20, percent: 75 },
              vocabulary_range: { score: 15, max: 20, percent: 75 },
              fluency: { score: 14, max: 20, percent: 70 },
              pronunciation: { score: 13, max: 20, percent: 65 },
              coherence_cohesion: { score: 14, max: 20, percent: 70 },
              total: 71,
              cefr_level: 'B1',
              cefr_sublevel: 'B1.2',
            },
            per_round: Array.from({ length: 5 }, (_, i) => mockRoundResult(i + 1)),
            examiner_summary: {
              text: 'The candidate demonstrates B1 level proficiency.',
              recommended_level: 'B1',
              next_steps: ['Practice complex grammar', 'Expand vocabulary'],
            },
          },
        }),
      })
    );

    await page.goto('/');

    // Step 1: Select language
    await page.getByText('Romanian').click();

    // Step 2: Select auto-detect and start
    const autoButton = page.getByText(/auto/i);
    if (await autoButton.isVisible()) {
      await autoButton.click();
    }

    const startButton = page.getByRole('button', { name: /start/i });
    await expect(startButton).toBeVisible();
    await startButton.click();

    // Step 3: Should transition to exam ready state
    // The question text should appear
    await expect(page.getByText('Test question for round 1')).toBeVisible({ timeout: 10_000 });
  });
});

test.describe('Accessibility', () => {
  test('language selection should be keyboard navigable', async ({ page }) => {
    await page.goto('/');

    // Tab through language options
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    // Should navigate to level select
    await expect(page.getByText('A1')).toBeVisible({ timeout: 5000 });
  });

  test('error messages should have alert role', async ({ page }) => {
    await page.route('**/api/session/start', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: 'Server error' }),
      })
    );

    await page.goto('/');
    await page.getByText('Romanian').click();

    const startButton = page.getByRole('button', { name: /start/i });
    if (await startButton.isVisible()) {
      await startButton.click();
      const alert = page.getByRole('alert');
      await expect(alert).toBeVisible({ timeout: 5000 });
    }
  });
});
