INSERT INTO "roles" ("name", "description")
VALUES
  ('admin', 'Full system access'),
  ('manager', 'Management access with approval capabilities'),
  ('staff', 'Basic operational access')
ON CONFLICT ("name") DO NOTHING;
