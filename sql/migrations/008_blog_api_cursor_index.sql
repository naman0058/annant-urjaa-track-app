-- Non-destructive: speeds blog list pagination on (published_at, id).
-- Safe to re-run only via migrate script that checks index existence.

CREATE INDEX idx_blog_published_id ON blog_posts (published_at, id);