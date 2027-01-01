// src/dependency-rules.spec.ts proves that every rule still fires, with one
// deliberate violation per rule in dependency-fixtures/.

/** Matches packages by their folder, or by their name if they cannot be resolved. */
const pkg = (...names) => {
  const any = names.join('|')
  return `(^|/)node_modules/(${any})(/|$)|^(${any})(/|$)`
}
const DATABASE = [
  pkg('@dawa/database', '@dawa/medicines', 'drizzle-orm', 'pg', '@electric-sql/pglite'),
  '(^|/)packages/(database|medicines)/',
]
const CONTRACTS = [pkg('@dawa/contracts', 'zod'), '(^|/)packages/contracts/']
const SIGN_IN = [pkg('@nestjs/authentication', '@nestjs/authorization', '@nestjs/throttler')]
/** Which modules a module may use (SAD §7.2). The demo may use all of them. */
const CONTEXT_MAP = {
  identity: [],
  administration: ['identity'],
  audit: ['identity'],
  catalogue: [],
  pharmacy: ['identity'],
  discovery: ['identity', 'catalogue', 'pharmacy'],
  reservation: ['identity', 'catalogue', 'pharmacy', 'discovery'],
  // Nobody needs it: what there is to tell arrives as a job.
  notification: ['identity', 'pharmacy', 'discovery', 'reservation'],
}
const tables = (module) => `(^|/)database/src/schema/${module}\\.ts$`
const NOT_TESTS = '\\.spec\\.ts$'

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Files that need each other belong together or need a third one.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'module-boundary',
      severity: 'error',
      comment: 'A module uses another module only through its index.ts (SAD §17.1).',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/([^/]+)/',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'module-boundary',
      severity: 'error',
      comment: 'Commands for the terminal use the same door as other modules.',
      from: { path: '^src/cli/' },
      to: { path: '^src/modules/', pathNot: '^src/modules/[^/]+/index\\.ts$' },
    },
    ...Object.entries(CONTEXT_MAP).map(([module, others]) => ({
      name: 'context-map',
      severity: 'error',
      comment: 'Modules depend on each other in one direction only (SAD §7.2).',
      from: { path: `^src/modules/${module}/` },
      to: {
        path: '^src/modules/',
        pathNot: [module, ...others].map((each) => `^src/modules/${each}/`),
      },
    })),
    {
      name: 'platform-no-modules',
      severity: 'error',
      comment: 'app/ and shared-kernel/ serve the modules and do not know them.',
      from: { path: '^src/(app|shared-kernel)/', pathNot: '^src/app/app\\.module\\.ts$' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'domain-is-plain-typescript',
      severity: 'error',
      comment: 'Domain code uses only itself and the shared kernel: no NestJS, database or Node.',
      from: { path: '^src/modules/([^/]+)/domain/', pathNot: NOT_TESTS },
      to: {
        pathNot: ['^src/modules/$1/domain/', '^src/shared-kernel/'],
      },
    },
    {
      name: 'application-knows-no-adapter',
      severity: 'error',
      comment: 'It names what it needs in ports/, and the module file says who does it (SAD §7.4).',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: '^src/modules/[^/]+/(infrastructure|interface)/' },
    },
    {
      name: 'shared-kernel-stands-alone',
      severity: 'error',
      comment: 'Or it could hand something of app/ on to the use cases.',
      from: { path: '^src/shared-kernel/', pathNot: NOT_TESTS },
      to: { pathNot: '^src/shared-kernel/' },
    },
    {
      name: 'application-knows-no-platform',
      severity: 'error',
      comment:
        'It uses the ports in shared-kernel/. The two exceptions end with issue 105, step E.',
      from: { path: '^src/modules/(?!(identity|audit)/)[^/]+/application/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'adapters-do-not-know-each-other',
      severity: 'error',
      comment: 'What comes in and what goes out meet only in the application (SAD §7.4).',
      from: { path: '^src/modules/[^/]+/(infrastructure|interface)/' },
      to: {
        path: '^src/modules/[^/]+/(infrastructure|interface)/',
        pathNot: '^src/modules/[^/]+/$1/',
      },
    },
    {
      name: 'nobody-needs-the-terminal',
      severity: 'error',
      comment: 'Commands for the terminal use the modules, never the other way round.',
      from: { path: '^src/', pathNot: ['^src/cli/', '\\.spec\\.ts$', '^src/__tests__/'] },
      to: { path: '^src/cli/' },
    },
    {
      name: 'database-only-in-infrastructure',
      severity: 'error',
      comment: 'Other layers use a repository, so rules can be read without SQL.',
      from: { path: '^src/modules/[^/]+/(domain|application|interface)/' },
      to: { path: DATABASE },
    },
    {
      name: 'own-tables-only',
      severity: 'error',
      comment: 'Only a module itself reads and writes its tables (SAD §7.3). SQL text is not seen.',
      from: { path: `^src/modules/(?!demo/)([^/]+)/` },
      to: { path: tables('[^/]+'), pathNot: tables('$1') },
    },
    {
      name: 'sign-in-package-behind-ports',
      severity: 'error',
      comment: 'Application code uses our own ports, so the package can be replaced (ADR-0025).',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: SIGN_IN },
    },
    {
      name: 'job-package-in-one-place',
      severity: 'error',
      comment: 'Only app/jobs/ adds jobs, always in the transaction of the change (ADR-0005).',
      from: { path: '^src/', pathNot: '^src/app/jobs/' },
      to: { path: pkg('pg-boss') },
    },
    {
      name: 'contracts-only-in-interface',
      severity: 'error',
      comment: 'The shape of the web API must not reach into the rules.',
      from: { path: '^src/modules/[^/]+/(domain|application|infrastructure)/' },
      to: { path: CONTRACTS },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    preserveSymlinks: true,
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['main', 'types'],
    },
  },
}
