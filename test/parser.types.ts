import { createOpenApiParser, type OpenApiDocument } from "../src/index";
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

// Compile-time checks for `parseRequestBody` and JSON-widened `OpenApiDocument` parameters.
export const verifyParseRequestBodyTypes = (
  data: unknown,
  mixedWidgetsMethod: "get" | "post",
  widenedLocation: string,
) => {
  // Valid calls: required and optional requestBody, omitted and explicit JSON, non-JSON explicit.
  const created = parser.parseRequestBody("/api/widgets", "post", data);
  const createdExplicit = parser.parseRequestBody("/api/widgets", "post", data, "application/json");
  const updatedOptional = parser.parseRequestBody("/api/widgets/{id}", "put", data);
  const patched = parser.parseRequestBody("/api/widgets/{id}", "patch", data);
  const patchedExplicit = parser.parseRequestBody(
    "/api/widgets/{id}",
    "patch",
    data,
    "application/merge-patch+json",
  );
  const form = parser.parseRequestBody(
    "/api/forms",
    "post",
    data,
    "application/x-www-form-urlencoded",
  );
  const multipart = parser.parseRequestBody("/api/forms", "post", data, "multipart/form-data");

  // JSON-imported OpenAPI documents widen parameter `in` to `string`.
  const jsonWidenedDoc: OpenApiDocument = {
    paths: {
      "/api/widgets": {
        parameters: [{ name: "limit", in: widenedLocation, schema: { type: "integer" } }],
        get: { responses: {} },
      },
    },
  };
  const jsonWidenedParser = createOpenApiParser<TestPaths, TestComponents>(jsonWidenedDoc);

  const createdName: string = created.name;
  const createdExplicitName: string = createdExplicit.name;
  const updatedName: string = updatedOptional.name;
  const patchedName: string | undefined = patched.name;
  const patchedExplicitName: string | undefined = patchedExplicit.name;
  const formEmail: string = form.email;
  const multipartTitle: string = multipart.title;

  // @ts-expect-error GET /api/widgets has no request body.
  parser.parseRequestBody("/api/widgets", "get", data);

  // @ts-expect-error GET /api/widgets has no request body even with an explicit contentType.
  parser.parseRequestBody("/api/widgets", "get", data, "application/json");

  // @ts-expect-error POST /api/forms declares only non-JSON request bodies, so contentType is required.
  parser.parseRequestBody("/api/forms", "post", data);

  // @ts-expect-error Undeclared contentType on POST /api/widgets.
  parser.parseRequestBody("/api/widgets", "post", data, "application/xml");

  // @ts-expect-error Undeclared contentType on POST /api/forms.
  parser.parseRequestBody("/api/forms", "post", data, "application/json");

  // @ts-expect-error GET /api/auth/login declares `requestBody?: never`.
  parser.parseRequestBody("/api/auth/login", "get", data);

  // @ts-expect-error A mixed method union containing a method without a request body is rejected.
  parser.parseRequestBody("/api/widgets", mixedWidgetsMethod, data);

  return {
    createdName,
    createdExplicitName,
    updatedName,
    patchedName,
    patchedExplicitName,
    formEmail,
    multipartTitle,
    jsonWidenedParser,
  };
};
