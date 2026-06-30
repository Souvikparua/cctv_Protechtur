import { test, expect } from '@playwright/test'

test.describe('Search Bar - Keyboard Navigation', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to homepage where navbar is visible
    await page.goto('/')
    await page.waitForLoadState('networkidle')
  })

  test('should expand search on icon click (desktop)', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Different viewport handling')

    const searchButton = page.locator('button[aria-label="Open search"]').first()
    const searchInput = page.locator('input[aria-label="Search products"]').first()

    // Initially, input should not be visible
    await expect(searchInput).not.toBeVisible()

    // Click search icon
    await searchButton.click()
    await page.waitForTimeout(200)

    // Input should now be visible and focused
    await expect(searchInput).toBeVisible()
    await expect(searchInput).toBeFocused()
  })

  test('should perform search after 2+ characters', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()

    // Open search
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)

    // Type less than 2 characters - should not make request
    await searchInput.type('a')
    await page.waitForTimeout(100)

    // Type one more character to reach 2 chars
    await searchInput.type('b', { delay: 50 })
    await page.waitForTimeout(400) // Wait for debounce

    // Should now show results or "No results found" message
    const dropdown = page.locator('text=/results found|Loading|Products|Categories|Brands/i')
    await expect(dropdown).toBeVisible({ timeout: 3000 })
  })

  test('should navigate results with arrow keys (down arrow)', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()

    // Open and type
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)
    await searchInput.type('camera', { delay: 30 })
    await page.waitForTimeout(400) // Debounce

    // Wait for results to appear
    await page.waitForTimeout(500)

    // Get first result
    const firstResult = page.locator('[role="option"]').first()

    // Press arrow down
    await searchInput.press('ArrowDown')
    await page.waitForTimeout(100)

    // First result should have highlight (bg-slate-50)
    await expect(firstResult).toHaveClass(/bg-slate-50/)
  })

  test('should navigate results with arrow keys (up arrow)', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()

    // Open and type
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)
    await searchInput.type('camera', { delay: 30 })
    await page.waitForTimeout(400)
    await page.waitForTimeout(500)

    // Move down twice
    await searchInput.press('ArrowDown')
    await page.waitForTimeout(50)
    await searchInput.press('ArrowDown')
    await page.waitForTimeout(50)

    // Move back up
    await searchInput.press('ArrowUp')
    await page.waitForTimeout(100)

    // Second result should now be highlighted
    const secondResult = page.locator('[role="option"]').nth(1)
    await expect(secondResult).toHaveClass(/bg-slate-50/)
  })

  test('should close dropdown with Escape key', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()
    const dropdown = page.locator('.max-h-64')

    // Open search
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)

    // Type to open dropdown
    await searchInput.type('test', { delay: 30 })
    await page.waitForTimeout(400)

    // Dropdown should be visible or loading
    await page.waitForTimeout(300)

    // Press Escape
    await searchInput.press('Escape')
    await page.waitForTimeout(200)

    // Dropdown should be hidden
    await expect(dropdown).not.toBeVisible()
  })

  test('should clear search text with X button', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()

    // Open and type
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)
    await searchInput.type('test product')
    await page.waitForTimeout(100)

    // Find and click clear button (X icon)
    const clearButton = page.locator('button[aria-label="Clear search"]')
    await expect(clearButton).toBeVisible()
    await clearButton.click()
    await page.waitForTimeout(100)

    // Input should be empty
    await expect(searchInput).toHaveValue('')
  })

  test('should close search when clicking outside (desktop)', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Different viewport handling')

    const searchButton = page.locator('button[aria-label="Open search"]').first()
    const navbar = page.locator('nav').first()

    // Open search
    await searchButton.click()
    await page.waitForTimeout(100)

    // Click outside the search container (on navbar background)
    await navbar.click({ position: { x: 50, y: 20 } })
    await page.waitForTimeout(200)

    // Search input should be hidden
    const searchInput = page.locator('input[aria-label="Search products"]').first()
    await expect(searchInput).not.toBeVisible()
  })

  test('should save recent searches to localStorage', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()

    // Open search
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)

    // Type and search
    await searchInput.type('test search', { delay: 30 })
    await page.waitForTimeout(400)

    // Check localStorage
    const recentSearches = await page.evaluate(() => {
      return JSON.parse(localStorage.getItem('recentSearches') || '[]')
    })

    expect(recentSearches).toContain('test search')
  })

  test('should show recent searches when dropdown empty', async ({ page }) => {
    // Set recent searches in localStorage
    await page.evaluate(() => {
      localStorage.setItem('recentSearches', JSON.stringify(['previous search', 'old query']))
    })

    // Open search
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)

    // Wait for dropdown
    await page.waitForTimeout(300)

    // Recent searches should be visible
    const recentSection = page.locator('text=Recent Searches')
    await expect(recentSection).toBeVisible({ timeout: 2000 })
  })

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })

    const searchButton = page.locator('button[aria-label="Open search mobile"]')

    // Search button should be visible on mobile
    await expect(searchButton).toBeVisible()

    // Click to open
    await searchButton.click()
    await page.waitForTimeout(200)

    // Dropdown should appear
    const dropdown = page.locator('.max-h-64')
    await expect(dropdown).toBeVisible({ timeout: 3000 })
  })

  test('should have proper ARIA labels for accessibility', async ({ page }) => {
    const searchButtons = page.locator('button[aria-label*="search"]')
    const searchInput = page.locator('input[aria-label="Search products"]')

    // Check that buttons have aria-labels
    await expect(searchButtons).not.toHaveCount(0)

    // Open search
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)

    // Input should have aria-label
    await expect(searchInput.first()).toHaveAttribute('aria-label', 'Search products')
  })

  test('should debounce search requests', async ({ page }) => {
    const searchInput = page.locator('input[aria-label="Search products"]').first()
    let requestCount = 0

    // Track API requests
    page.on('request', (request) => {
      if (request.url().includes('/api/search')) {
        requestCount++
      }
    })

    // Open search
    await page.locator('button[aria-label="Open search"]').first().click()
    await page.waitForTimeout(100)

    // Type multiple characters quickly
    await searchInput.type('a', { delay: 10 })
    await searchInput.type('b', { delay: 10 })
    await searchInput.type('c', { delay: 10 })
    await searchInput.type('d', { delay: 10 })

    // Wait for debounce to complete
    await page.waitForTimeout(500)

    // Should only make 1 request (debounced), not 4
    expect(requestCount).toBeLessThanOrEqual(1)
  })
})
