import { createOpenApiParser } from "../src/index";
import { openApiDoc, type TestComponents, type TestPaths } from "./parser.test";

const parser = createOpenApiParser<TestPaths, TestComponents>(openApiDoc);

// Compile-time checks verified by `pnpm check` (`tsc --noEmit`).
// Each `@ts-expect-error` fails if `parseResponse` allows an undeclared, non-JSON,
// or omitted non-200 status code to collapse to `never`.
export const verifyParseResponseTypes = (data: unknown, mixedWidgetsMethod: "get" | "post") => {
  // Valid calls: 200-capable route with omitted status, explicit 201, explicit 422.
  const listed = parser.parseResponse("/api/widgets", "get", data);
  const created = parser.parseResponse("/api/widgets", "post", data, 201);
  const invalid = parser.parseResponse("/api/widgets/{id}", "put", data, 422);

  const count: number = listed.items.length;
  const id: string = created.id;
  const title: string = invalid.title;

  // @ts-expect-error POST /api/widgets declares only 201 and 422, not 200.
  parser.parseResponse("/api/widgets", "post", data);

  // @ts-expect-error 404 is not a declared JSON status on POST /api/widgets.
  parser.parseResponse("/api/widgets", "post", data, 404);

  // @ts-expect-error 302 on GET /api/auth/login has no JSON response body.
  parser.parseResponse("/api/auth/login", "get", data, 302);

  // @ts-expect-error Explicit status type argument requires a matching status value.
  parser.parseResponse<"/api/widgets", "post", 201>("/api/widgets", "post", data);

  // @ts-expect-error Explicit non-200 status type argument requires a status value.
  parser.parseResponse<"/api/widgets/{id}", "put", 422>("/api/widgets/{id}", "put", data);

  // @ts-expect-error Two type arguments with a non-200 status must not match the omitted-status overload.
  parser.parseResponse<"/api/widgets", "post">("/api/widgets", "post", data, 201);

  // @ts-expect-error GET /api/widgets/{id}/download returns a non-JSON 200 body.
  parser.parseResponse("/api/widgets/{id}/download", "get", data);

  // @ts-expect-error A mixed method union containing a non-200 method cannot omit status.
  parser.parseResponse("/api/widgets", mixedWidgetsMethod, data);

  // @ts-expect-error Undeclared content type on POST /api/widgets 422.
  parser.parseResponse("/api/widgets", "post", data, 422, "application/xml");

  return { count, id, title };
};
