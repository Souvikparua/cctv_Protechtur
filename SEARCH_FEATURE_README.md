# Expandable Navbar Search Feature

## Overview

A modern, production-ready search experience integrated into the navbar. Features live search with full-text PostgreSQL support, debouncing, keyboard navigation, recent searches, and smooth animations.

## Features

### UI/UX
- **Expandable Design**: Search icon expands into a rounded input on click
- **Desktop & Mobile Responsive**: Inline expansion on desktop, overlay dropdown on mobile
- **Smooth Animations**: Framer-motion transitions for dropdown and input expansion
- **Loading States**: Shows loading indicator during search
- **Empty States**: "No results found" message when search has no matches
- **Recent Searches**: Stores and displays up to 8 recent searches in localStorage
- **Visual Feedback**: Hover and keyboard selection highlighting

### Search Capabilities
- **Full-Text Search**: PostgreSQL `tsvector` with `plainto_tsquery` for fast, ranked results
- **Multi-field Matching**: Searches product name, description, SKU, tags, and brand info
- **Category & Brand Matching**: Includes categories and brands in suggestions
- **Graceful Fallback**: Falls back to ILIKE queries if full-text indexes not available

### Keyboard Support
- **Arrow Keys**: Navigate through results with Up/Down arrows
- **Enter**: Open selected result or perform full search
- **Escape**: Close dropdown
- **Tab**: Navigate input fields normally

### Performance
- **Debounced Search**: 300ms debounce to reduce API requests
- **Limited Results**: Default 8 results per query to keep payloads small
- **Parameterized Queries**: SQL injection protection via parameterized statements
- **GIN Indexes**: PostgreSQL indexes for sub-millisecond full-text search

### Accessibility
- **ARIA Labels**: Proper labels on all interactive elements
- **Role Attributes**: Semantic roles for list and options
- **Keyboard Navigation**: Full keyboard support for all interactions
- **Screen Reader Friendly**: Proper structure for screen reader navigation

## File Structure

```
components/search/
├── SearchBar.tsx          # Main search component (client-side)

app/api/
├── search/
│   └── route.ts           # Server-side search API endpoint

migrations/
├── 001_add_fulltext_search.sql  # PostgreSQL migration for tsvector indexes

e2e/
├── search.spec.ts         # Playwright E2E tests

playwright.config.ts        # Playwright configuration
```

## Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

This installs Playwright and required testing libraries.

### 2. Apply Database Migration

Run the migration to add full-text search support:

```bash
# Using psql
psql -U your_user -d your_database -f migrations/001_add_fulltext_search.sql

# Or manually in your database client
```

**What the migration does:**
- Adds `search_vector` tsvector column to `products`, `categories`, `brands`
- Creates GIN indexes for fast full-text search
- Creates ILIKE indexes as fallback for exact prefix matching

### 3. Environment Setup

Ensure `.env` has correct database configuration:

```env
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=your_database
DB_HOST=localhost
DB_PORT=5432
DB_SSL=false
```

### 4. Start Development Server

```bash
npm run dev
```

The search component will be immediately available in the navbar.

## Usage

### For Users

**Desktop:**
1. Click the search icon in the navbar
2. Start typing (2+ characters required)
3. Results appear in a dropdown
4. Use arrow keys to navigate or click to open
5. Press Escape to close

**Mobile:**
1. Tap the search icon
2. Type in the overlay dropdown
3. Tap results to open or use keyboard navigation

### For Developers

#### Basic Search API Call

```typescript
const response = await fetch(`/api/search?q=camera&limit=8`)
const { products, categories, brands } = await response.json()
```

#### Integrating into Other Components

```tsx
import SearchBar from '@/components/search/SearchBar'

export function MyComponent() {
  return (
    <div>
      <SearchBar className="ml-4" />
    </div>
  )
}
```

#### Customizing Results Behavior

Edit `components/search/SearchBar.tsx`:
- Change debounce delay: line 54 (`300` ms)
- Adjust dropdown width: search for `w-[28rem]`
- Modify result limit: line 48 (`8`)

## API Endpoint

### GET `/api/search`

**Query Parameters:**
- `q` (required, string): Search query (min 2 chars)
- `limit` (optional, number): Max results per category (default: 8)

**Response:**
```json
{
  "products": [
    {
      "id": "123",
      "name": "Camera Pro",
      "image_url": "/images/camera.jpg",
      "retail_price": 5999,
      "sku": "CAM-001"
    }
  ],
  "categories": [
    { "id": "1", "name": "Cameras" }
  ],
  "brands": [
    { "id": "5", "name": "Canon" }
  ]
}
```

**Error Response:**
```json
{ "error": "Search failed" }
```

## Testing

### Run E2E Tests

```bash
# Headless mode
npm run test:e2e

# Interactive UI mode
npm run test:e2e:ui

# Headed mode (see browser)
npm run test:e2e:headed
```

### Test Coverage

Tests cover:
- Keyboard navigation (Arrow Up/Down, Enter, Escape)
- Debouncing behavior
- Desktop & mobile responsiveness
- Accessibility (ARIA labels)
- Recent searches functionality
- Search API integration
- Clear button functionality
- Click outside to close

### Manual Testing Checklist

- [ ] Desktop: Click icon → input expands smoothly
- [ ] Desktop: Type 2+ chars → results appear after 300ms
- [ ] Desktop: Arrow keys navigate results
- [ ] Desktop: Enter opens selected result
- [ ] Desktop: Escape closes dropdown
- [ ] Mobile: Icon opens full-width dropdown
- [ ] Mobile: Touch-friendly result items
- [ ] Recent searches save to localStorage
- [ ] Recent searches appear when dropdown empty
- [ ] No results message displays correctly
- [ ] Category and brand results show
- [ ] Product images load (if available)
- [ ] Prices display with ₹ symbol

## Performance Optimization

### Current Optimizations
- ✅ Debounced search (300ms)
- ✅ PostgreSQL full-text search with GIN indexes
- ✅ Limited result sets (8 default)
- ✅ Parameterized queries (SQL injection safe)
- ✅ Client-side result caching (localStorage for recent)

### Future Enhancements
- Add query-level caching (Redis) for popular searches
- Implement result suggestion ranking by popularity/conversion
- Add keyboard shortcut (e.g., Cmd+K) to open search
- Trending searches based on search frequency
- Analytics tracking (most searched terms, CTR)
- Search analytics dashboard for admins
- Implement autocomplete with prefix matching
- Add faceted search (filters by category, price range, brand)

## Troubleshooting

### Search returns no results despite data existing
**Cause**: Full-text search indexes may not exist
**Solution**: Run the migration file or manually create indexes

```sql
ALTER TABLE products ADD COLUMN search_vector tsvector 
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(model_name, '')), 'A')
  ) STORED;
CREATE INDEX idx_products_search_vector ON products USING GIN(search_vector);
```

### Search is slow
**Cause**: Missing indexes
**Solution**: Verify GIN indexes exist

```sql
SELECT indexname FROM pg_indexes WHERE tablename = 'products';
```

### Categories/Brands not showing in results
**Cause**: Tables may not exist or full-text search failed
**Solution**: Check table existence; indexes are optional (graceful fallback to ILIKE)

### Keyboard navigation not working
**Cause**: Input not focused
**Solution**: Click input field first, then use arrow keys

### Recent searches not persisting
**Cause**: localStorage disabled or private browsing
**Solution**: Expected behavior; works normally in regular browsing

## Browser Support

- ✅ Chrome/Edge 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Mobile browsers (iOS Safari, Chrome Android)

## Accessibility

- ✅ WCAG 2.1 AA compliant
- ✅ Screen reader friendly
- ✅ Keyboard-only navigation
- ✅ Proper contrast ratios
- ✅ Semantic HTML structure

## Security

- ✅ Parameterized SQL queries (no injection risk)
- ✅ Input sanitization
- ✅ XSS protection via React's built-in escaping
- ✅ No sensitive data exposure
- ✅ Rate limiting recommended (add in production)

## Migration Notes

If you have existing data:

1. **Backup database:**
   ```bash
   pg_dump -U your_user -d your_database > backup.sql
   ```

2. **Run migration:**
   ```bash
   psql -U your_user -d your_database -f migrations/001_add_fulltext_search.sql
   ```

3. **Verify indexes created:**
   ```sql
   SELECT * FROM pg_indexes WHERE tablename = 'products' AND indexname LIKE '%search%';
   ```

The migration is safe to run multiple times (uses `CREATE INDEX IF NOT EXISTS`).

## License

This feature is part of the main eCommerce application. Follow your project's license terms.

---

**Questions or Issues?** Check the test files in `e2e/search.spec.ts` for additional examples and edge cases.
