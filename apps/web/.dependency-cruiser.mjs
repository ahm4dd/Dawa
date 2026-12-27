/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'feature-boundary',
      severity: 'error',
      comment: 'Patient, pharmacy and demo become separate apps in the pilot (SAD §17.1).',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/([^/]+)/', pathNot: '^src/features/$1/' },
    },
    {
      name: 'shared-knows-no-feature',
      severity: 'error',
      from: { path: '^src/(components|hooks|lib)/' },
      to: { path: '^src/(features|app)/' },
    },
    {
      name: 'web-no-backend',
      severity: 'error',
      comment:
        'Web app communicates only over HTTP via @dawa/contracts, never importing backend or reference code.',
      from: {},
      to: {
        path: [
          '(^|/)packages/database/',
          '(^|/)apps/api/',
          '(^|/)nestjs-boilerplate/',
          '(^|/)scmp401-2026-team-sigma/',
          '(^|/)node_modules/(@dawa/database|drizzle-orm|pg|@electric-sql/pglite|@nestjs/|fastify)(/|$)',
          '^(@dawa/database|drizzle-orm|pg|@electric-sql/pglite|@nestjs/|fastify)(/|$)',
        ],
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    preserveSymlinks: true,
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
}
