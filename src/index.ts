import addFormats from "ajv-formats";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020.js";

export type { ValidateFunction };

export type ParameterLocation = "path" | "query" | "header" | "cookie";

export interface OpenApiReferenceObject {
  readonly $ref: string;
}

export interface OpenApiParameterObject {
  readonly name: string;
  readonly in: ParameterLocation | (string & {});
  readonly required?: boolean;
  readonly schema?: unknown;
}

export interface OpenApiResponseContent {
  readonly schema?: unknown;
}

export interface OpenApiRequestBodyObject {
  readonly required?: boolean;
  readonly content?: Record<string, OpenApiResponseContent>;
}

export interface OpenApiResponseObject {
  readonly description?: unknown;
  readonly content?: Record<string, OpenApiResponseContent>;
}

export interface OpenApiOperationObject {
  readonly parameters?: readonly (OpenApiParameterObject | OpenApiReferenceObject)[];
  readonly requestBody?: OpenApiRequestBodyObject | OpenApiReferenceObject;
  readonly responses?: Record<string, OpenApiResponseObject | OpenApiReferenceObject>;
}

export interface OpenApiPathItemObject {
  readonly parameters?: readonly (OpenApiParameterObject | OpenApiReferenceObject)[];
  readonly [key: string]: unknown;
}

export interface OpenApiDocument {
  readonly paths?: Record<string, OpenApiPathItemObject | undefined>;
  readonly components?: {
    readonly schemas?: Record<string, unknown>;
    readonly requestBodies?: Record<string, OpenApiRequestBodyObject | OpenApiReferenceObject>;
    readonly parameters?: Record<string, OpenApiParameterObject | OpenApiReferenceObject>;
    readonly responses?: Record<string, OpenApiResponseObject | OpenApiReferenceObject>;
  };
}

export interface CreateOpenApiParserOptions {
  readonly allErrors?: boolean;
}

export type HttpMethod = "get" | "put" | "post" | "delete" | "options" | "head" | "patch" | "trace";

export type ResponseStatusCode = number | `${1 | 2 | 3 | 4 | 5}XX` | "default";

// The methods a path actually offers: drops `?: never` arms and `parameters`,
// so a wrong HTTP verb is a compile error naming the offered ones.
export type Methods<TPaths, P extends keyof TPaths> = {
  [M in keyof TPaths[P]]: TPaths[P][M] extends { responses: unknown } ? M : never;
}[keyof TPaths[P]] &
  HttpMethod;

type ResponsesOf<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
> = M extends keyof TPaths[P]
  ? TPaths[P][M] extends { responses: infer Responses }
    ? Responses
    : never
  : never;

type ContentOf<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
  S extends number,
> = S extends keyof ResponsesOf<TPaths, P, M>
  ? ResponsesOf<TPaths, P, M>[S] extends { content: infer Content }
    ? Content
    : never
  : never;

export type JsonContentTypes<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
  S extends number,
> = Extract<keyof ContentOf<TPaths, P, M, S>, "application/json" | `${string}+json`>;

export type JsonStatuses<TPaths, P extends keyof TPaths, M extends Methods<TPaths, P>> = {
  [S in keyof ResponsesOf<TPaths, P, M>]: S extends number
    ? [JsonContentTypes<TPaths, P, M, S>] extends [never]
      ? never
      : S
    : never;
}[keyof ResponsesOf<TPaths, P, M>];

type Json200Methods<TPaths, P extends keyof TPaths> = {
  [M in Methods<TPaths, P>]: 200 extends JsonStatuses<TPaths, P, M> ? M : never;
}[Methods<TPaths, P>];

type DefaultJsonContentType<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
  S extends number,
> =
  "application/json" extends JsonContentTypes<TPaths, P, M, S>
    ? Extract<JsonContentTypes<TPaths, P, M, S>, "application/json">
    : JsonContentTypes<TPaths, P, M, S>;

export type ResponseBody<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
  S extends number,
  C extends string = DefaultJsonContentType<TPaths, P, M, S>,
> = C extends keyof ContentOf<TPaths, P, M, S> ? ContentOf<TPaths, P, M, S>[C] : never;

type RequestBodyContentOf<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
> = M extends keyof TPaths[P]
  ? TPaths[P][M] extends { requestBody?: infer Body }
    ? [NonNullable<Body>] extends [never]
      ? never
      : NonNullable<Body> extends { content: infer Content }
        ? Content
        : never
    : never
  : never;

export type RequestBodyContentTypes<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
> = [RequestBodyContentOf<TPaths, P, M>] extends [never]
  ? never
  : Extract<keyof RequestBodyContentOf<TPaths, P, M>, string>;

export type RequestBodyMethods<TPaths, P extends keyof TPaths> = {
  [M in Methods<TPaths, P>]: [RequestBodyContentTypes<TPaths, P, M>] extends [never] ? never : M;
}[Methods<TPaths, P>];

export type JsonRequestBodyContentTypes<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
> = Extract<RequestBodyContentTypes<TPaths, P, M>, "application/json" | `${string}+json`>;

type JsonRequestBodyMethods<TPaths, P extends keyof TPaths> = {
  [M in Methods<TPaths, P>]: [JsonRequestBodyContentTypes<TPaths, P, M>] extends [never]
    ? never
    : M;
}[Methods<TPaths, P>];

type DefaultJsonRequestBodyContentType<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
> =
  "application/json" extends JsonRequestBodyContentTypes<TPaths, P, M>
    ? Extract<JsonRequestBodyContentTypes<TPaths, P, M>, "application/json">
    : JsonRequestBodyContentTypes<TPaths, P, M>;

export type RequestBody<
  TPaths,
  P extends keyof TPaths,
  M extends Methods<TPaths, P>,
  C extends string = DefaultJsonRequestBodyContentType<TPaths, P, M>,
> = C extends keyof RequestBodyContentOf<TPaths, P, M>
  ? RequestBodyContentOf<TPaths, P, M>[C]
  : never;

type ComponentSchemas<TComponents> = TComponents extends { schemas: infer Schemas }
  ? Schemas
  : never;

export type SchemaName<TComponents> = Extract<keyof ComponentSchemas<TComponents>, string>;

export type SchemaBody<
  TComponents,
  K extends SchemaName<TComponents>,
> = K extends keyof ComponentSchemas<TComponents> ? ComponentSchemas<TComponents>[K] : never;

export interface OpenApiParser<TPaths, TComponents = never> {
  /** Compiles and caches the AJV validator for a route's JSON response body. */
  readonly responseValidator: <T = unknown>(
    path: string,
    method: string,
    status?: ResponseStatusCode,
    contentType?: string,
  ) => ValidateFunction<T>;
  /** Validates `data` against the route's OpenAPI response schema and returns its static type. */
  readonly parseResponse: {
    <
      P extends keyof TPaths,
      M extends Methods<TPaths, P>,
      const S extends JsonStatuses<TPaths, P, M>,
      const C extends JsonContentTypes<TPaths, P, M, S> = DefaultJsonContentType<TPaths, P, M, S>,
    >(
      path: P,
      method: M,
      data: unknown,
      status: S,
      contentType?: C,
    ): ResponseBody<TPaths, P, M, S, C>;
    <P extends keyof TPaths, M extends Methods<TPaths, P> & Json200Methods<TPaths, P>>(
      path: P,
      method: M,
      data: unknown,
    ): ResponseBody<TPaths, P, M, Extract<JsonStatuses<TPaths, P, M>, 200>>;
  };
  /** Compiles and caches the AJV validator for a route's request body. */
  readonly requestBodyValidator: <T = unknown>(
    path: string,
    method: string,
    contentType?: string,
  ) => ValidateFunction<T>;
  /**
   * Validates `data` against the route's OpenAPI request body schema and returns its static type.
   */
  readonly parseRequestBody: {
    <
      P extends keyof TPaths,
      M extends Methods<TPaths, P> & RequestBodyMethods<TPaths, P>,
      const C extends RequestBodyContentTypes<TPaths, P, M>,
    >(
      path: P,
      method: M,
      data: unknown,
      contentType: C,
    ): RequestBody<TPaths, P, M, C>;
    <P extends keyof TPaths, M extends Methods<TPaths, P> & JsonRequestBodyMethods<TPaths, P>>(
      path: P,
      method: M,
      data: unknown,
    ): RequestBody<TPaths, P, M>;
  };
  /**
   * Compiles and caches the AJV validator for a route's path, query, header, or cookie parameter.
   */
  readonly parameterValidator: <T = unknown>(
    path: string,
    method: string,
    location: ParameterLocation,
    name: string,
  ) => ValidateFunction<T>;
  /** Compiles and caches the AJV validator for a named component schema. */
  readonly componentValidator: <T = unknown>(name: string) => ValidateFunction<T>;
  /** Validates `data` against a named OpenAPI component schema and returns its static type. */
  readonly parseSchema: <K extends SchemaName<TComponents>>(
    name: K,
    data: unknown,
  ) => SchemaBody<TComponents, K>;
  /** Formats an AJV error array into a human-readable string. */
  readonly formatErrors: (errors: ValidateFunction["errors"]) => string;
}

const OPENAPI_SCHEMA_ID = "openapi";

const escapePointer = (segment: string): string =>
  encodeURIComponent(segment.replaceAll("~", "~0").replaceAll("/", "~1"));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getPathItem = (
  document: OpenApiDocument,
  path: string,
): Record<string, unknown> | undefined => {
  const paths = document.paths;
  if (!isRecord(paths) || !Object.hasOwn(paths, path)) {
    return undefined;
  }
  const pathItem = paths[path];
  return isRecord(pathItem) ? pathItem : undefined;
};

const getOperation = (
  document: OpenApiDocument,
  path: string,
  method: string,
): Record<string, unknown> | undefined => {
  const pathItem = getPathItem(document, path);
  if (pathItem === undefined || !Object.hasOwn(pathItem, method)) {
    return undefined;
  }
  const operation = pathItem[method];
  return isRecord(operation) ? operation : undefined;
};

const pickJsonContentType = (
  content: Record<string, unknown>,
  requested?: string,
): string | undefined => {
  if (requested !== undefined) {
    return Object.hasOwn(content, requested) ? requested : undefined;
  }
  if (Object.hasOwn(content, "application/json")) {
    return "application/json";
  }
  return Object.keys(content).find((key) => key.endsWith("+json"));
};

interface ResolvedLocalRef {
  readonly value: Record<string, unknown>;
  readonly pointer: string;
}

// Local-only `$ref` resolver kept inline because `createOpenApiParser` is synchronous and keeps
// the unrewritten document under AJV's `openapi#` root so cyclic `#/components/schemas/*` pointers
// compile natively, with runtime dependencies limited to `ajv` and `ajv-formats`. Checked
// candidates: `@apidevtools/json-schema-ref-parser` (16.x) and `@scalar/openapi-parser` (0.29.x)
// dereference asynchronously and rewrite schemas; `@hyperjump/json-pointer` (2.x) and `jsonpointer`
// (5.x) evaluate raw pointers without URI-fragment decoding, `$ref` chain traversal, or cycle
// detection.
const resolveLocalRef = (
  document: OpenApiDocument,
  candidate: Record<string, unknown>,
  initialPointer: string,
  contextLabel: string,
): ResolvedLocalRef => {
  let current = candidate;
  let currentPointer = initialPointer;
  const visited = new Set<string>([initialPointer]);

  while (Object.hasOwn(current, "$ref") && typeof current.$ref === "string") {
    const ref = current.$ref;
    if (!ref.startsWith("#/")) {
      throw new Error(`External or unsupported $ref "${ref}" for ${contextLabel}`);
    }

    const rawSegments = ref.slice(2).split("/");
    let target: unknown = document;
    const escapedSegments: string[] = [];

    for (const rawSegment of rawSegments) {
      let decoded: string;
      try {
        decoded = decodeURIComponent(rawSegment);
      } catch {
        throw new Error(`Malformed URI escape in $ref "${ref}" while resolving ${contextLabel}`);
      }
      // RFC 6901 requires unescaping `~1` before `~0` so `~01` becomes `~1`, not `/`.
      const segment = decoded.replaceAll("~1", "/").replaceAll("~0", "~");
      if (!isRecord(target) || !Object.hasOwn(target, segment)) {
        throw new Error(`Unresolved $ref "${ref}" while resolving ${contextLabel}`);
      }
      target = target[segment];
      escapedSegments.push(escapePointer(segment));
    }

    if (!isRecord(target)) {
      throw new Error(`Unresolved $ref "${ref}" while resolving ${contextLabel}`);
    }

    const nextPointer = `${OPENAPI_SCHEMA_ID}#/${escapedSegments.join("/")}`;
    if (visited.has(nextPointer)) {
      throw new Error(`Cyclic $ref "${ref}" while resolving ${contextLabel}`);
    }
    visited.add(nextPointer);

    current = target;
    currentPointer = nextPointer;
  }

  return { value: current, pointer: currentPointer };
};

/**
 * Creates a runtime-validated, statically typed parser from an OpenAPI 3.1 JSON document and
 * `openapi-typescript`-generated `paths` (and optionally `components`) types.
 */
export const createOpenApiParser = <TPaths, TComponents = never>(
  document: OpenApiDocument,
  options?: CreateOpenApiParserOptions,
): OpenApiParser<TPaths, TComponents> => {
  const ajv = new Ajv2020({ strict: false, allErrors: options?.allErrors ?? false });
  addFormats(ajv);
  ajv.addSchema(document, OPENAPI_SCHEMA_ID);

  const responseValidator = <T = unknown>(
    path: string,
    method: string,
    status: ResponseStatusCode = 200,
    contentType?: string,
  ): ValidateFunction<T> => {
    const contextLabel = `${method.toUpperCase()} ${path}`;
    const operation = getOperation(document, path, method);
    const responses = operation?.responses;
    const statusKey = String(status);
    const rawResponse =
      isRecord(responses) && Object.hasOwn(responses, statusKey) ? responses[statusKey] : undefined;

    if (isRecord(rawResponse)) {
      const initialPointer = `${OPENAPI_SCHEMA_ID}#/paths/${escapePointer(path)}/${escapePointer(method)}/responses/${escapePointer(statusKey)}`;
      const resolved = resolveLocalRef(document, rawResponse, initialPointer, contextLabel);
      const content = resolved.value.content;
      const resolvedType = isRecord(content)
        ? pickJsonContentType(content, contentType)
        : undefined;

      if (resolvedType !== undefined) {
        const pointer = `${resolved.pointer}/content/${escapePointer(resolvedType)}/schema`;
        const validate = ajv.getSchema<T>(pointer);
        if (validate !== undefined) {
          return validate;
        }
      }
    }

    const target = contentType ? ` (${contentType})` : "";
    throw new Error(
      `No JSON response schema in the OpenAPI document for ${contextLabel} with status ${status}${target}`,
    );
  };

  const requestBodyValidator = <T = unknown>(
    path: string,
    method: string,
    contentType?: string,
  ): ValidateFunction<T> => {
    const contextLabel = `${method.toUpperCase()} ${path}`;
    const operation = getOperation(document, path, method);
    const rawRequestBody = operation?.requestBody;

    if (isRecord(rawRequestBody)) {
      const initialPointer = `${OPENAPI_SCHEMA_ID}#/paths/${escapePointer(path)}/${escapePointer(method)}/requestBody`;
      const resolved = resolveLocalRef(document, rawRequestBody, initialPointer, contextLabel);
      const content = resolved.value.content;
      const resolvedType = isRecord(content)
        ? pickJsonContentType(content, contentType)
        : undefined;

      if (resolvedType !== undefined) {
        const pointer = `${resolved.pointer}/content/${escapePointer(resolvedType)}/schema`;
        const validate = ajv.getSchema<T>(pointer);
        if (validate !== undefined) {
          return validate;
        }
      }
    }

    const target = contentType ? ` (${contentType})` : "";
    throw new Error(`No request body schema in the OpenAPI document for ${contextLabel}${target}`);
  };

  const parameterValidator = <T = unknown>(
    path: string,
    method: string,
    location: ParameterLocation,
    name: string,
  ): ValidateFunction<T> => {
    const contextLabel = `${method.toUpperCase()} ${path}`;
    const operation = getOperation(document, path, method);
    if (operation === undefined) {
      throw new Error(`No operation in the OpenAPI document for ${contextLabel}`);
    }

    const pathItem = getPathItem(document, path);
    const paramSources: readonly { readonly list: unknown; readonly basePointer: string }[] = [
      {
        list: operation.parameters,
        basePointer: `${OPENAPI_SCHEMA_ID}#/paths/${escapePointer(path)}/${escapePointer(method)}/parameters`,
      },
      {
        list: pathItem?.parameters,
        basePointer: `${OPENAPI_SCHEMA_ID}#/paths/${escapePointer(path)}/parameters`,
      },
    ];

    const normalizedName = location === "header" ? name.toLowerCase() : name;

    for (const source of paramSources) {
      if (!Array.isArray(source.list)) {
        continue;
      }
      for (let index = 0; index < source.list.length; index += 1) {
        const entry: unknown = source.list[index];
        if (!isRecord(entry)) {
          continue;
        }
        const resolved = resolveLocalRef(
          document,
          entry,
          `${source.basePointer}/${index}`,
          contextLabel,
        );
        const entryLocation = resolved.value.in;
        const entryName = resolved.value.name;
        if (entryLocation !== location || typeof entryName !== "string") {
          continue;
        }
        const matches =
          location === "header" ? entryName.toLowerCase() === normalizedName : entryName === name;
        if (!matches) {
          continue;
        }

        const pointer = `${resolved.pointer}/schema`;
        const validate = ajv.getSchema<T>(pointer);
        if (validate !== undefined) {
          return validate;
        }

        throw new Error(
          `No schema for ${location} parameter "${name}" in the OpenAPI document for ${contextLabel}`,
        );
      }
    }

    throw new Error(
      `No ${location} parameter "${name}" in the OpenAPI document for ${contextLabel}`,
    );
  };

  const componentValidator = <T = unknown>(name: string): ValidateFunction<T> => {
    const schemas = document.components?.schemas;
    if (!isRecord(schemas) || !Object.hasOwn(schemas, name)) {
      throw new Error(`No component schema named "${name}" in the OpenAPI document`);
    }
    const pointer = `${OPENAPI_SCHEMA_ID}#/components/schemas/${escapePointer(name)}`;
    const validate = ajv.getSchema<T>(pointer);
    if (validate === undefined) {
      throw new Error(`No component schema named "${name}" in the OpenAPI document`);
    }
    return validate;
  };

  function parseResponse<
    P extends keyof TPaths,
    M extends Methods<TPaths, P>,
    const S extends JsonStatuses<TPaths, P, M>,
    const C extends JsonContentTypes<TPaths, P, M, S> = DefaultJsonContentType<TPaths, P, M, S>,
  >(
    path: P,
    method: M,
    data: unknown,
    status: S,
    contentType?: C,
  ): ResponseBody<TPaths, P, M, S, C>;
  function parseResponse<
    P extends keyof TPaths,
    M extends Methods<TPaths, P> & Json200Methods<TPaths, P>,
  >(
    path: P,
    method: M,
    data: unknown,
  ): ResponseBody<TPaths, P, M, Extract<JsonStatuses<TPaths, P, M>, 200>>;
  function parseResponse<
    P extends keyof TPaths,
    M extends Methods<TPaths, P>,
    S extends JsonStatuses<TPaths, P, M>,
    C extends JsonContentTypes<TPaths, P, M, S> = DefaultJsonContentType<TPaths, P, M, S>,
  >(
    path: P,
    method: M,
    data: unknown,
    status?: S,
    contentType?: C,
  ): ResponseBody<TPaths, P, M, S, C> {
    const resolvedStatus = status ?? 200;
    const validate = responseValidator<ResponseBody<TPaths, P, M, S, C>>(
      String(path),
      method,
      resolvedStatus,
      contentType,
    );
    if (!validate(data)) {
      throw new Error(
        `Response for ${method.toUpperCase()} ${String(path)} (${resolvedStatus}) failed contract validation: ${ajv.errorsText(validate.errors)}`,
      );
    }
    return data;
  }

  function parseRequestBody<
    P extends keyof TPaths,
    M extends Methods<TPaths, P> & RequestBodyMethods<TPaths, P>,
    const C extends RequestBodyContentTypes<TPaths, P, M>,
  >(path: P, method: M, data: unknown, contentType: C): RequestBody<TPaths, P, M, C>;
  function parseRequestBody<
    P extends keyof TPaths,
    M extends Methods<TPaths, P> & JsonRequestBodyMethods<TPaths, P>,
  >(path: P, method: M, data: unknown): RequestBody<TPaths, P, M>;
  function parseRequestBody<
    P extends keyof TPaths,
    M extends Methods<TPaths, P>,
    C extends RequestBodyContentTypes<TPaths, P, M> = DefaultJsonRequestBodyContentType<
      TPaths,
      P,
      M
    >,
  >(path: P, method: M, data: unknown, contentType?: C): RequestBody<TPaths, P, M, C> {
    const validate = requestBodyValidator<RequestBody<TPaths, P, M, C>>(
      String(path),
      method,
      contentType,
    );
    if (!validate(data)) {
      throw new Error(
        `Request body for ${method.toUpperCase()} ${String(path)} failed contract validation: ${ajv.errorsText(validate.errors)}`,
      );
    }
    return data;
  }

  const parseSchema = <K extends SchemaName<TComponents>>(
    name: K,
    data: unknown,
  ): SchemaBody<TComponents, K> => {
    const validate = componentValidator<SchemaBody<TComponents, K>>(name);
    if (!validate(data)) {
      throw new Error(
        `Schema "${name}" failed contract validation: ${ajv.errorsText(validate.errors)}`,
      );
    }
    return data;
  };

  const formatErrors = (errors: ValidateFunction["errors"]): string => ajv.errorsText(errors);

  return {
    responseValidator,
    parseResponse,
    requestBodyValidator,
    parseRequestBody,
    parameterValidator,
    componentValidator,
    parseSchema,
    formatErrors,
  };
};
