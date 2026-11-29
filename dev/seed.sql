-- Synthetic fixtures only. Re-running startup must not overwrite agent changes.
BEGIN;

INSERT INTO tenants (id, name, slug, keycloak_realm, keycloak_organization_id, keycloak_organization_alias)
VALUES ('da0d6bc3-cfda-40a8-835e-dfb4b4a4cd59', 'Demo-Werkstatt', 'demo-werkstatt',
        'schreinerei-local', '711a99f1-c057-4d99-93b0-031f1948c153', 'demo-werkstatt')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, tenant_id, keycloak_user_id, email, name, role)
VALUES ('f35495ca-a2d2-457c-a546-7164bc8ba83a', 'da0d6bc3-cfda-40a8-835e-dfb4b4a4cd59',
        'e6d38856-d807-42bd-a931-9619acf8acd1', 'admin@schreinerei.test', 'Local Admin', 'admin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO categories (id, tenant_id, name)
VALUES ('363f6e6d-6529-44d1-b420-8246411289af', 'da0d6bc3-cfda-40a8-835e-dfb4b4a4cd59', 'Demo-Holz')
ON CONFLICT (id) DO NOTHING;

COMMIT;
