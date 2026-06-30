import { getPool } from '@/lib/db';

export type HeroBannerRow = {
  id: number;
  title: string;
  image_url: string;
  link_url: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export async function ensureHeroBannersTable() {
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS homepage_hero_banners (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      link_url TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE homepage_hero_banners
    ADD COLUMN IF NOT EXISTS link_url TEXT NOT NULL DEFAULT ''
  `);

  await pool.query(`
    ALTER TABLE homepage_hero_banners
    ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0
  `);

  await pool.query(`
    ALTER TABLE homepage_hero_banners
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE
  `);

  await pool.query(`
    ALTER TABLE homepage_hero_banners
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    ALTER TABLE homepage_hero_banners
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_homepage_hero_banners_active_order
    ON homepage_hero_banners (is_active, display_order, created_at)
  `);
}

function mapHeroBannerRow(row: any): HeroBannerRow {
  return {
    id: Number(row.id),
    title: String(row.title || ''),
    image_url: String(row.image_url || ''),
    link_url: String(row.link_url || ''),
    display_order: Number(row.display_order) || 0,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function getActiveHeroBanners() {
  await ensureHeroBannersTable();
  const pool = getPool();

  const result = await pool.query(`
    SELECT *
    FROM homepage_hero_banners
    WHERE is_active = TRUE
    ORDER BY display_order ASC, created_at DESC
  `);

  return result.rows.map(mapHeroBannerRow);
}

export async function getAllHeroBanners() {
  await ensureHeroBannersTable();
  const pool = getPool();

  const result = await pool.query(`
    SELECT *
    FROM homepage_hero_banners
    ORDER BY is_active DESC, display_order ASC, created_at DESC
  `);

  return result.rows.map(mapHeroBannerRow);
}
