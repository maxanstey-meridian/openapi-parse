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
  "/api/auth/login": {
    get: {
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
        responses: {
          "201": {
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
    },
    "/api/widgets/{id}": {
      put: {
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
      ProblemDetails: {
        type: "object",
        required: ["title", "status"],
        properties: {
          title: { type: "string" },
          status: { type: "integer" },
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
  });
});
