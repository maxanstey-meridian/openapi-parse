import { describe, expect, expectTypeOf, it } from "vitest";
import { createOpenApiParser, type OpenApiDocument } from "../src/index";

export interface TestComponents {
  schemas: {
    Widget: {
      id: string;
      name: string;
      createdAt: string;
      parent?: TestComponents["schemas"]["Widget"] | null;
    };
    CreateWidgetInput: {
      name: string;
      parent?: TestComponents["schemas"]["Widget"] | null;
    };
    PatchWidgetInput: {
      name?: string;
    };
    ProblemDetails: {
      title: string;
      status: number;
    };
  };
}

export interface TestPaths {
  "/api/widgets": {
    get: {
      responses: {
        200: {
          content: {
            "application/json": {
              items: TestComponents["schemas"]["Widget"][];
            };
          };
        };
      };
    };
    post: {
      requestBody: {
        content: {
          "application/json": TestComponents["schemas"]["CreateWidgetInput"];
        };
      };
      responses: {
        201: {
          content: {
            "application/json": TestComponents["schemas"]["Widget"];
          };
        };
        422: {
          content: {
            "application/problem+json": TestComponents["schemas"]["ProblemDetails"];
          };
        };
      };
    };
  };
  "/api/widgets/{id}": {
    put: {
      requestBody?: {
        content: {
          "application/json": TestComponents["schemas"]["CreateWidgetInput"];
        };
      };
      responses: {
        200: {
          content: {
            "application/json": TestComponents["schemas"]["Widget"];
          };
        };
        422: {
          content: {
            "application/problem+json": TestComponents["schemas"]["ProblemDetails"];
          };
        };
      };
    };
    patch: {
      requestBody: {
        content: {
          "application/merge-patch+json": TestComponents["schemas"]["PatchWidgetInput"];
        };
      };
      responses: {
        200: {
          content: {
            "application/json": TestComponents["schemas"]["Widget"];
          };
        };
      };
    };
  };
  "/api/widgets/{id}/download": {
    get: {
      responses: {
        200: {
          content: {
            "application/octet-stream": string;
          };
        };
      };
    };
  };
  "/api/forms": {
    post: {
      requestBody: {
        content: {
          "application/x-www-form-urlencoded": {
            email: string;
            subscribe?: string;
          };
          "multipart/form-data": {
            title: string;
            fileName: string;
          };
        };
      };
      responses: {
        200: {
          content: {
            "application/json": { ok: boolean };
          };
        };
      };
    };
  };
  "/api/auth/login": {
    get: {
      requestBody?: never;
      responses: {
        302: {
          content?: never;
        };
      };
    };
  };
}

export const openApiDoc: OpenApiDocument = {
  paths: {
    "/api/widgets": {
      get: {
        parameters: [
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100 },
          },
          {
            name: "X-Request-Id",
            in: "header",
            schema: { type: "string", format: "uuid" },
          },
          {
            name: "session",
            in: "cookie",
            schema: { type: "string", minLength: 8 },
          },
          { $ref: "#/components/parameters/CursorParam" },
          {
            name: "noSchema",
            in: "query",
          },
        ],
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["items"],
                  properties: {
                    items: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Widget" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateWidgetInput" },
            },
          },
        },
        responses: {
          "201": {
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Widget" },
              },
            },
          },
          "422": { $ref: "#/components/responses/ProblemResponse" },
        },
      },
    },
    "/api/widgets/{id}": {
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          schema: { type: "string", pattern: "^w_[0-9]+$" },
        },
        {
          name: "trace",
          in: "query",
          schema: { type: "string", minLength: 1 },
        },
        { $ref: "#/components/parameters/VersionHeader" },
      ],
      put: {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", pattern: "^put_[0-9]+$" },
          },
          {
            name: "trace",
            in: "query",
          },
        ],
        requestBody: { $ref: "#/components/requestBodies/ChainedWidgetBody" },
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Widget" },
              },
            },
          },
          "422": {
            content: {
              "application/problem+json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
      patch: {
        requestBody: {
          required: true,
          content: {
            "application/merge-patch+json": {
              schema: { $ref: "#/components/schemas/PatchWidgetInput" },
            },
          },
        },
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Widget" },
              },
            },
          },
        },
      },
    },
    "/api/forms": {
      post: {
        requestBody: {
          required: true,
          content: {
            "application/x-www-form-urlencoded": {
              schema: {
                type: "object",
                required: ["email"],
                properties: {
                  email: { type: "string", format: "email" },
                  subscribe: { type: "string", enum: ["yes", "no"] },
                },
              },
            },
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["title", "fileName"],
                properties: {
                  title: { type: "string", minLength: 1 },
                  fileName: { type: "string", minLength: 1 },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["ok"],
                  properties: { ok: { type: "boolean" } },
                },
              },
            },
          },
        },
      },
    },
    "/api/ref-edge-cases": {
      post: {
        parameters: [
          { $ref: "#/components/parameters/a~1b" },
          { $ref: "#/components/parameters/a~0b" },
          { $ref: "#/components/parameters/foo~01bar" },
          { $ref: "#/components/parameters/My%20Param" },
          { $ref: "#/components/parameters/a%2520b" },
        ],
        requestBody: { $ref: "#/components/requestBodies/ExternalRefBody" },
        responses: {},
      },
      put: {
        requestBody: { $ref: "#/components/requestBodies/MissingTarget" },
        responses: {},
      },
      patch: {
        requestBody: { $ref: "#/components/requestBodies/CycleA" },
        responses: {},
      },
      delete: {
        requestBody: { $ref: "#/components/requestBodies/SelfCycle" },
        responses: {},
      },
    },
    "/api/ref-malformed": {
      get: {
        parameters: [{ $ref: "#/components/parameters/bad%ZZ" }],
        responses: {},
      },
      post: {
        parameters: [{ $ref: "#/components/parameters/__proto__" }],
        responses: {},
      },
      put: {
        parameters: [{ $ref: "#/components/parameters/constructor" }],
        responses: {},
      },
      delete: {
        parameters: [{ $ref: "https://example.com/params.json#/id" }],
        responses: {},
      },
    },
  },
  components: {
    schemas: {
      Widget: {
        type: "object",
        required: ["id", "name", "createdAt"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          parent: {
            anyOf: [{ $ref: "#/components/schemas/Widget" }, { type: "null" }],
          },
        },
      },
      CreateWidgetInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", minLength: 1 },
          parent: {
            anyOf: [{ $ref: "#/components/schemas/Widget" }, { type: "null" }],
          },
        },
      },
      PatchWidgetInput: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1 },
        },
      },
      ProblemDetails: {
        type: "object",
        required: ["title", "status"],
        properties: {
          title: { type: "string" },
          status: { type: "integer" },
        },
      },
      "Rate%20Limit": {
        type: "object",
        required: ["remaining"],
        properties: {
          remaining: { type: "integer", minimum: 0 },
        },
      },
    },
    requestBodies: {
      WidgetBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/CreateWidgetInput" },
          },
        },
      },
      ChainedWidgetBody: {
        $ref: "#/components/requestBodies/WidgetBody",
      },
      ExternalRefBody: {
        $ref: "./external.yaml#/components/requestBodies/WidgetBody",
      },
      CycleA: {
        $ref: "#/components/requestBodies/CycleB",
      },
      CycleB: {
        $ref: "#/components/requestBodies/CycleA",
      },
      SelfCycle: {
        $ref: "#/components/requestBodies/SelfCycle",
      },
    },
    parameters: {
      CursorParam: {
        name: "cursor",
        in: "query",
        schema: { type: "string", pattern: "^cur_[a-z0-9]+$" },
      },
      VersionHeader: {
        name: "X-Api-Version",
        in: "header",
        schema: { type: "string", enum: ["1", "2"] },
      },
      "a/b": {
        name: "slashParam",
        in: "query",
        schema: { type: "string", const: "slash" },
      },
      "a~b": {
        name: "tildeParam",
        in: "query",
        schema: { type: "string", const: "tilde" },
      },
      "foo~1bar": {
        name: "orderParam",
        in: "query",
        schema: { type: "string", const: "order" },
      },
      "My Param": {
        name: "spaceParam",
        in: "query",
        schema: { type: "string", const: "space" },
      },
      "a%20b": {
        name: "percentParam",
        in: "query",
        schema: { type: "string", const: "percent" },
      },
    },
    responses: {
      ProblemResponse: {
        content: {
          "application/problem+json": {
            schema: { $ref: "#/components/schemas/ProblemDetails" },
          },
        },
      },
    },
  },
};

describe("createOpenApiParser", () => {
  const parser = createOpenApiParser<TestPaths, TestComponents>(openApiDoc);

  it("parses a 200 response by default and infers the static response type", () => {
    const body = parser.parseResponse("/api/widgets", "get", {
      items: [
        {
          id: "w_1",
          name: "Alpha",
          createdAt: "2026-11-27T10:00:00Z",
        },
      ],
    });

    expectTypeOf(body).toEqualTypeOf<{ items: TestComponents["schemas"]["Widget"][] }>();
    expect(body.items).toHaveLength(1);
    expect(body.items[0]?.name).toBe("Alpha");
  });

  it("accepts RFC 3339 date-time offsets and rejects invalid or impossible calendar dates", () => {
    const withOffset = parser.parseResponse(
      "/api/widgets",
      "post",
      {
        id: "w_2",
        name: "Beta",
        createdAt: "2026-11-27T10:00:00.123456+00:00",
      },
      201,
    );
    expect(withOffset.createdAt).toBe("2026-11-27T10:00:00.123456+00:00");

    const withNegativeOffset = parser.parseResponse(
      "/api/widgets",
      "post",
      {
        id: "w_3",
        name: "Gamma",
        createdAt: "2026-11-27t10:00:00-05:30",
      },
      201,
    );
    expect(withNegativeOffset.createdAt).toBe("2026-11-27t10:00:00-05:30");

    expect(() =>
      parser.parseResponse(
        "/api/widgets",
        "post",
        {
          id: "w_4",
          name: "Bad Date",
          createdAt: "not-a-date",
        },
        201,
      ),
    ).toThrow(/failed contract validation/);

    expect(() =>
      parser.parseResponse(
        "/api/widgets",
        "post",
        {
          id: "w_5",
          name: "Impossible Date",
          createdAt: "2026-99-99T99:99:99+00:00",
        },
        201,
      ),
    ).toThrow(/failed contract validation/);
  });

  it("validates a parameterised route with an explicit non-200 status", () => {
    const problem = parser.parseResponse(
      "/api/widgets/{id}",
      "put",
      { title: "Invalid widget", status: 422 },
      422,
    );
    expectTypeOf(problem).toEqualTypeOf<TestComponents["schemas"]["ProblemDetails"]>();
    expect(problem.title).toBe("Invalid widget");

    expect(() =>
      parser.parseResponse("/api/widgets/{id}", "put", { title: 422, status: "bad" }, 422),
    ).toThrow(/failed contract validation/);
  });

  it("resolves cyclic $ref schemas natively", () => {
    const nested = parser.parseResponse(
      "/api/widgets",
      "post",
      {
        id: "w_child",
        name: "Child",
        createdAt: "2026-11-27T10:00:00Z",
        parent: {
          id: "w_parent",
          name: "Parent",
          createdAt: "2026-11-27T09:00:00+00:00",
          parent: null,
        },
      },
      201,
    );

    expect(nested.parent?.name).toBe("Parent");
  });

  it("supports application/problem+json responses automatically and with explicit contentType", () => {
    const problem = parser.parseResponse(
      "/api/widgets",
      "post",
      { title: "Invalid widget", status: 422 },
      422,
    );

    expectTypeOf(problem).toEqualTypeOf<TestComponents["schemas"]["ProblemDetails"]>();
    expect(problem.title).toBe("Invalid widget");

    const explicit = parser.parseResponse(
      "/api/widgets",
      "post",
      { title: "Invalid widget", status: 422 },
      422,
      "application/problem+json",
    );
    expect(explicit.status).toBe(422);
  });

  it("validates standalone component schemas with parseSchema", () => {
    const widget = parser.parseSchema("Widget", {
      id: "w_6",
      name: "Standalone",
      createdAt: "2026-11-27T12:00:00+01:00",
    });

    expectTypeOf(widget).toEqualTypeOf<TestComponents["schemas"]["Widget"]>();
    expect(widget.id).toBe("w_6");

    expect(() => parser.parseSchema("Widget", { id: "w_6" })).toThrow(/failed contract validation/);
  });

  it("throws a clear error when a route, status, content type, or component schema is missing", () => {
    expect(() => parser.responseValidator("/api/missing", "get", 200)).toThrow(
      /No JSON response schema in the OpenAPI document for GET \/api\/missing with status 200/,
    );
    expect(() => parser.responseValidator("/api/widgets", "post", 201, "application/xml")).toThrow(
      /application\/xml/,
    );
    expect(() => parser.componentValidator("MissingDto")).toThrow(
      /No component schema named "MissingDto"/,
    );
  });

  it("caches compiled validators across calls", () => {
    const first = parser.responseValidator("/api/widgets", "get", 200);
    const second = parser.responseValidator("/api/widgets", "get", 200);
    expect(first).toBe(second);

    const firstComp = parser.componentValidator("Widget");
    const secondComp = parser.componentValidator("Widget");
    expect(firstComp).toBe(secondComp);

    const firstBody = parser.requestBodyValidator("/api/widgets", "post");
    const secondBody = parser.requestBodyValidator("/api/widgets", "post");
    expect(firstBody).toBe(secondBody);

    const firstParam = parser.parameterValidator("/api/widgets", "get", "query", "limit");
    const secondParam = parser.parameterValidator("/api/widgets", "get", "query", "limit");
    expect(firstParam).toBe(secondParam);
  });

  it("validates JSON, *+json, form-urlencoded, multipart, and recursive request bodies", () => {
    const jsonValidator = parser.requestBodyValidator("/api/widgets", "post");
    expect(
      jsonValidator({
        name: "Alpha",
        parent: {
          id: "w_1",
          name: "Root",
          createdAt: "2026-11-27T10:00:00Z",
          parent: null,
        },
      }),
    ).toBe(true);
    expect(jsonValidator({ name: "" })).toBe(false);
    expect(jsonValidator({ name: "Alpha", parent: { id: 123 } })).toBe(false);

    const mergePatchValidator = parser.requestBodyValidator("/api/widgets/{id}", "patch");
    expect(mergePatchValidator({ name: "Renamed" })).toBe(true);
    expect(mergePatchValidator({ unknown: true })).toBe(false);

    const explicitMergePatch = parser.requestBodyValidator(
      "/api/widgets/{id}",
      "patch",
      "application/merge-patch+json",
    );
    expect(explicitMergePatch).toBe(mergePatchValidator);

    const formValidator = parser.requestBodyValidator(
      "/api/forms",
      "post",
      "application/x-www-form-urlencoded",
    );
    expect(formValidator({ email: "a@example.com", subscribe: "yes" })).toBe(true);
    expect(formValidator({ email: "not-an-email" })).toBe(false);

    const multipartValidator = parser.requestBodyValidator(
      "/api/forms",
      "post",
      "multipart/form-data",
    );
    expect(multipartValidator({ title: "Report", fileName: "report.pdf" })).toBe(true);
    expect(multipartValidator({ title: "Report" })).toBe(false);
  });

  it("resolves chained local #/components/requestBodies $refs and rejects invalid $refs", () => {
    const chainedValidator = parser.requestBodyValidator("/api/widgets/{id}", "put");
    expect(chainedValidator({ name: "Updated" })).toBe(true);
    expect(chainedValidator({})).toBe(false);

    expect(() => parser.requestBodyValidator("/api/widgets", "get")).toThrow(
      /No request body schema in the OpenAPI document for GET \/api\/widgets/,
    );
    expect(() => parser.requestBodyValidator("/api/widgets", "post", "application/xml")).toThrow(
      /POST \/api\/widgets \(application\/xml\)/,
    );
    expect(() => parser.requestBodyValidator("/api/ref-edge-cases", "post")).toThrow(
      /External or unsupported \$ref .*POST \/api\/ref-edge-cases/,
    );
    expect(() => parser.requestBodyValidator("/api/ref-edge-cases", "put")).toThrow(
      /Unresolved \$ref .*PUT \/api\/ref-edge-cases/,
    );
    expect(() => parser.requestBodyValidator("/api/ref-edge-cases", "patch")).toThrow(
      /Cyclic \$ref .*PATCH \/api\/ref-edge-cases/,
    );
    expect(() => parser.requestBodyValidator("/api/ref-edge-cases", "delete")).toThrow(
      /Cyclic \$ref .*DELETE \/api\/ref-edge-cases/,
    );
  });

  it("validates path, query, case-insensitive header, cookie, and component $ref parameters", () => {
    const pathParam = parser.parameterValidator("/api/widgets/{id}", "patch", "path", "id");
    expect(pathParam("w_42")).toBe(true);
    expect(pathParam("bad_id")).toBe(false);

    const queryParam = parser.parameterValidator("/api/widgets", "get", "query", "limit");
    expect(queryParam(25)).toBe(true);
    expect(queryParam(0)).toBe(false);

    const headerLower = parser.parameterValidator("/api/widgets", "get", "header", "x-request-id");
    const headerUpper = parser.parameterValidator("/api/widgets", "get", "header", "X-REQUEST-ID");
    expect(headerLower).toBe(headerUpper);
    expect(headerLower("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(headerLower("not-a-uuid")).toBe(false);

    const cookieParam = parser.parameterValidator("/api/widgets", "get", "cookie", "session");
    expect(cookieParam("abcdefgh")).toBe(true);
    expect(cookieParam("short")).toBe(false);

    const refOpParam = parser.parameterValidator("/api/widgets", "get", "query", "cursor");
    expect(refOpParam("cur_abc123")).toBe(true);
    expect(refOpParam("bad")).toBe(false);

    const refPathHeader = parser.parameterValidator(
      "/api/widgets/{id}",
      "patch",
      "header",
      "x-api-version",
    );
    expect(refPathHeader("2")).toBe(true);
    expect(refPathHeader("9")).toBe(false);

    // Non-header parameters match case-sensitively.
    expect(() => parser.parameterValidator("/api/widgets", "get", "query", "LIMIT")).toThrow(
      /query parameter "LIMIT".*GET \/api\/widgets/,
    );
  });

  it("applies operation parameter override precedence and rejects undeclared operations", () => {
    // PUT overrides path-item `id` pattern (^w_[0-9]+$ -> ^put_[0-9]+$).
    const overriddenId = parser.parameterValidator("/api/widgets/{id}", "put", "path", "id");
    expect(overriddenId("put_7")).toBe(true);
    expect(overriddenId("w_7")).toBe(false);

    // PUT overrides path-item `trace` without a schema and must not fall back to the path item.
    expect(() => parser.parameterValidator("/api/widgets/{id}", "put", "query", "trace")).toThrow(
      /No schema for query parameter "trace".*PUT \/api\/widgets\/\{id\}/,
    );

    // DELETE is not declared on /api/widgets/{id} even though the path item has parameters.
    expect(() => parser.parameterValidator("/api/widgets/{id}", "delete", "path", "id")).toThrow(
      /No operation in the OpenAPI document for DELETE \/api\/widgets\/\{id\}/,
    );

    expect(() => parser.parameterValidator("/api/widgets", "get", "query", "unknown")).toThrow(
      /No query parameter "unknown".*GET \/api\/widgets/,
    );
    expect(() => parser.parameterValidator("/api/widgets", "get", "query", "noSchema")).toThrow(
      /No schema for query parameter "noSchema".*GET \/api\/widgets/,
    );
  });

  it("resolves local #/components/responses $ref in responseValidator and parseResponse", () => {
    const problem = parser.parseResponse(
      "/api/widgets",
      "post",
      { title: "Validation failed", status: 422 },
      422,
    );
    expect(problem).toEqual({ title: "Validation failed", status: 422 });

    expect(() =>
      parser.parseResponse("/api/widgets", "post", { title: 422, status: "bad" }, 422),
    ).toThrow(/failed contract validation/);
  });

  it("handles RFC 6901 unescaping, URI percent-decoding, malformed escapes, and prototype keys", () => {
    const slashParam = parser.parameterValidator(
      "/api/ref-edge-cases",
      "post",
      "query",
      "slashParam",
    );
    expect(slashParam("slash")).toBe(true);
    expect(slashParam("other")).toBe(false);

    const tildeParam = parser.parameterValidator(
      "/api/ref-edge-cases",
      "post",
      "query",
      "tildeParam",
    );
    expect(tildeParam("tilde")).toBe(true);
    expect(tildeParam("other")).toBe(false);

    const orderParam = parser.parameterValidator(
      "/api/ref-edge-cases",
      "post",
      "query",
      "orderParam",
    );
    expect(orderParam("order")).toBe(true);
    expect(orderParam("other")).toBe(false);

    const spaceParam = parser.parameterValidator(
      "/api/ref-edge-cases",
      "post",
      "query",
      "spaceParam",
    );
    expect(spaceParam("space")).toBe(true);
    expect(spaceParam("other")).toBe(false);

    const percentParam = parser.parameterValidator(
      "/api/ref-edge-cases",
      "post",
      "query",
      "percentParam",
    );
    expect(percentParam("percent")).toBe(true);
    expect(percentParam("other")).toBe(false);

    const percentSchema = parser.componentValidator("Rate%20Limit");
    expect(percentSchema({ remaining: 5 })).toBe(true);
    expect(percentSchema({ remaining: -1 })).toBe(false);

    expect(() => parser.parameterValidator("/api/ref-malformed", "get", "query", "any")).toThrow(
      /Malformed URI escape.*GET \/api\/ref-malformed/,
    );
    expect(() => parser.parameterValidator("/api/ref-malformed", "post", "query", "any")).toThrow(
      /Unresolved \$ref.*__proto__.*POST \/api\/ref-malformed/,
    );
    expect(() => parser.parameterValidator("/api/ref-malformed", "put", "query", "any")).toThrow(
      /Unresolved \$ref.*constructor.*PUT \/api\/ref-malformed/,
    );
    expect(() => parser.parameterValidator("/api/ref-malformed", "delete", "query", "any")).toThrow(
      /External or unsupported \$ref.*DELETE \/api\/ref-malformed/,
    );

    for (const key of ["constructor", "toString", "valueOf", "__proto__"]) {
      expect(() => parser.componentValidator(key)).toThrow(
        `No component schema named "${key}" in the OpenAPI document`,
      );
    }
  });

  it("parses request bodies with parseRequestBody for default JSON and explicit contentType", () => {
    const created = parser.parseRequestBody("/api/widgets", "post", { name: "Nova" });
    expectTypeOf(created).toEqualTypeOf<TestComponents["schemas"]["CreateWidgetInput"]>();
    expect(created.name).toBe("Nova");

    const patched = parser.parseRequestBody("/api/widgets/{id}", "patch", { name: "Updated" });
    expectTypeOf(patched).toEqualTypeOf<TestComponents["schemas"]["PatchWidgetInput"]>();
    expect(patched.name).toBe("Updated");

    const form = parser.parseRequestBody(
      "/api/forms",
      "post",
      { email: "user@example.com", subscribe: "no" },
      "application/x-www-form-urlencoded",
    );
    expectTypeOf(form).toEqualTypeOf<{ email: string; subscribe?: string }>();
    expect(form.email).toBe("user@example.com");

    expect(() => parser.parseRequestBody("/api/widgets", "post", { name: 123 })).toThrow(
      /Request body for POST \/api\/widgets failed contract validation/,
    );
    expect(() =>
      parser.parseRequestBody(
        "/api/forms",
        "post",
        { email: "bad" },
        "application/x-www-form-urlencoded",
      ),
    ).toThrow(/Request body for POST \/api\/forms failed contract validation/);
  });

  it("collects all validation errors when allErrors is true and stops at one by default", () => {
    const defaultValidator = parser.componentValidator("Widget");
    expect(defaultValidator({})).toBe(false);
    expect(defaultValidator.errors).toHaveLength(1);

    const allErrorsParser = createOpenApiParser<TestPaths, TestComponents>(openApiDoc, {
      allErrors: true,
    });
    const allErrorsValidator = allErrorsParser.componentValidator("Widget");
    expect(allErrorsValidator({})).toBe(false);
    expect(allErrorsValidator.errors?.length).toBeGreaterThanOrEqual(3);
  });

  it("formats AJV error arrays and empty/null errors with formatErrors", () => {
    const validate = parser.componentValidator("ProblemDetails");
    expect(validate({ title: 123 })).toBe(false);

    const formatted = parser.formatErrors(validate.errors);
    expect(formatted).toContain("status");

    expect(parser.formatErrors(null)).toBe("No errors");
    expect(parser.formatErrors(undefined)).toBe("No errors");
  });

  it("supports OpenAPI status ranges (1XX-5XX) and default in responseValidator", () => {
    const statusRangeDoc = {
      openapi: "3.1.0",
      info: { title: "Status Range API", version: "1.0.0" },
      paths: {
        "/api/status-ranges": {
          get: {
            responses: {
              "4XX": {
                description: "Client error",
                content: {
                  "application/problem+json": {
                    schema: {
                      type: "object",
                      required: ["title", "status"],
                      properties: {
                        title: { type: "string" },
                        status: { type: "integer" },
                      },
                    },
                  },
                },
              },
              default: {
                description: "Fallback error",
                content: {
                  "application/json": {
                    schema: {
                      type: "object",
                      required: ["message"],
                      properties: {
                        message: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };
    const rangeParser = createOpenApiParser<Record<string, never>>(statusRangeDoc);

    const validate4xx = rangeParser.responseValidator("/api/status-ranges", "get", "4XX");
    expect(validate4xx({ title: "Bad Request", status: 400 })).toBe(true);
    expect(validate4xx({ title: "Bad Request" })).toBe(false);

    const validateDefault = rangeParser.responseValidator("/api/status-ranges", "get", "default");
    expect(validateDefault({ message: "Unexpected error" })).toBe(true);
    expect(validateDefault({ message: 123 })).toBe(false);

    expect(() => rangeParser.responseValidator("/api/status-ranges", "get", "5XX")).toThrow(
      /GET \/api\/status-ranges with status 5XX/,
    );
  });
});
