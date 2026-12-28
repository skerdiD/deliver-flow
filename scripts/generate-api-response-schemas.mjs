import { format, resolveConfig } from "prettier";
import fs from "node:fs";
import ts from "typescript";
const targets = {
  "domain/features/admin/clients/types": ["AdminClient"],
  "domain/features/admin/clients/invite-types": [
    "AdminClientInvite",
    "CreatedClientInvite",
  ],
  "domain/features/admin/projects/types": ["AdminProject"],
  "domain/features/admin/dashboard/types": ["AdminDashboardData"],
  "domain/features/admin/analytics/types": ["AnalyticsPageData"],
  "domain/features/admin/operations/types": [
    "AdminMilestonesPageData",
    "AdminTasksPageData",
    "AdminFeedbackPageData",
    "AdminPaymentsPageData",
    "AdminFilesPageData",
    "AdminApprovalsPageData",
    "AdminSettingsData",
    "AdminWorkspaceSettingsData",
    "AdminTeamSettingsData",
  ],
  "domain/features/admin/notes/types": ["AdminNoteRecord"],
  "domain/features/client/portal/types": ["ClientPortalProject"],
  "domain/features/client/portal/state": [
    "ClientPortalState",
    "ClientProjectSelection",
  ],
  "domain/features/notifications/types": [
    "NotificationListItem",
    "NotificationCenterState",
  ],
  "domain/features/invitations/types": ["InvitePreview"],
};
const files = Object.keys(targets).map((f) => `shared/src/${f}.ts`);
const program = ts.createProgram(files, {
  strict: true,
  skipLibCheck: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
});
const checker = program.getTypeChecker();
function schema(type, stack = []) {
  if (stack.includes(type)) throw Error("Circular response type");
  const f = type.flags;
  if (f & ts.TypeFlags.Any || f & ts.TypeFlags.Unknown)
    throw Error("Unspecified response type " + checker.typeToString(type));
  if (f & ts.TypeFlags.StringLiteral)
    return `z.literal(${JSON.stringify(type.value)})`;
  if (f & ts.TypeFlags.NumberLiteral) return `z.literal(${type.value})`;
  if (f & ts.TypeFlags.BooleanLiteral)
    return `z.literal(${type.intrinsicName})`;
  if (f & ts.TypeFlags.String) return "z.string()";
  if (f & ts.TypeFlags.Number) return "z.number()";
  if (f & ts.TypeFlags.Null) return "z.null()";
  if (f & ts.TypeFlags.Undefined) return "z.undefined()";
  if (type.isUnion())
    return `z.union([${type.types.map((t) => schema(t, [...stack, type])).join(",")}])`;
  if (checker.isArrayType(type))
    return `z.array(${schema(checker.getTypeArguments(type)[0], [...stack, type])})`;
  const props = checker.getPropertiesOfType(type);
  if (!props.length)
    throw Error("Unsupported response type " + checker.typeToString(type));
  return `z.object({${props.map((p) => `${JSON.stringify(p.name)}:${schema(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? p.declarations[0]), [...stack, type])}${p.flags & ts.SymbolFlags.Optional ? ".optional()" : ""}`).join(",")}})`;
}
let output =
  '// Generated from the browser-safe DTO types by scripts/generate-api-response-schemas.mjs.\nimport {z} from "zod";\n';
for (const [file, names] of Object.entries(targets)) {
  const sf = program.getSourceFile(`shared/src/${file}.ts`);
  const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(sf));
  output += `import type {${names.join(",")}} from '../${file}.js';\n`;
  for (const name of names) {
    const symbol = exports.find((s) => s.name === name);
    if (!symbol) throw Error("Missing " + name);
    output += `export const ${name}Schema:z.ZodType<${name}>=${schema(checker.getDeclaredTypeOfSymbol(symbol))};\n`;
  }
}
fs.writeFileSync(
  "shared/src/schemas/responses.ts",
  await format(output, {
    ...(await resolveConfig("shared/src/schemas/responses.ts")),
    parser: "typescript",
  }),
);
console.log(
  "Generated exact response schemas for",
  Object.values(targets).flat().length,
  "DTOs",
);
