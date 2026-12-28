-- Full-text index for public blog search (mobile API + web). Run once on production.
ALTER TABLE blog_posts
  ADD FULLTEXT INDEX ft_blog_public_search (title, excerpt, meta_description, content_text);