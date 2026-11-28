import addFormats from "ajv-formats";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020.js";

export type { ValidateFunction };

export interface OpenApiResponseContent {
  readonly schema?: unknown;
}

export interface OpenApiResponseObject {
  readonly description?: unknown;
  readonly content?: Record<string, OpenApiResponseContent>;
}

export interface OpenApiOperationObject {
  readonly responses?: Record<string, OpenApiResponseObject>;
}

export interface OpenApiDocument {
  readonly paths?: Record<string, Record<string, OpenApiOperationObject | undefined> | undefined>;
  readonly components?: {
    readonly schemas?: Record<string, unknown>;
  };
}

export type HttpMethod = "get" | "put" | "post" | "delete" | "options" | "head" | "patch" | "trace";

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
    status?: number,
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
  /** Compiles and caches the AJV validator for a named component schema. */
  readonly componentValidator: <T = unknown>(name: string) => ValidateFunction<T>;
  /** Validates `data` against a named OpenAPI component schema and returns its static type. */
  readonly parseSchema: <K extends SchemaName<TComponents>>(
    name: K,
    data: unknown,
  ) => SchemaBody<TComponents, K>;
}

const OPENAPI_SCHEMA_ID = "openapi";

const escapePointer = (segment: string): string =>
  segment.replaceAll("~", "~0").replaceAll("/", "~1");

const pickJsonContentType = (
  content: Record<string, OpenApiResponseContent>,
  requested?: string,
): string | undefined => {
  if (requested !== undefined) {
    return requested in content ? requested : undefined;
  }
  if ("application/json" in content) {
    return "application/json";
  }
  return Object.keys(content).find((key) => key.endsWith("+json"));
};

/**
 * Creates a runtime-validated, statically typed parser from an OpenAPI 3.1 JSON document and
 * `openapi-typescript`-generated `paths` (and optionally `components`) types.
 */
export const createOpenApiParser = <TPaths, TComponents = never>(
  document: OpenApiDocument,
): OpenApiParser<TPaths, TComponents> => {
  const ajv = new Ajv2020({ strict: false });
  addFormats(ajv);
  ajv.addSchema(document, OPENAPI_SCHEMA_ID);

  const responseValidator = <T = unknown>(
    path: string,
    method: string,
    status = 200,
    contentType?: string,
  ): ValidateFunction<T> => {
    const content = document.paths?.[path]?.[method]?.responses?.[String(status)]?.content;
    const resolvedType = content ? pickJsonContentType(content, contentType) : undefined;

    if (resolvedType !== undefined) {
      const pointer = `${OPENAPI_SCHEMA_ID}#/paths/${escapePointer(path)}/${escapePointer(method)}/responses/${escapePointer(String(status))}/content/${escapePointer(resolvedType)}/schema`;
      const validate = ajv.getSchema<T>(pointer);
      if (validate !== undefined) {
        return validate;
      }
    }

    const target = contentType ? ` (${contentType})` : "";
    throw new Error(
      `No JSON response schema in the OpenAPI document for ${method.toUpperCase()} ${path} with status ${status}${target}`,
    );
  };

  const componentValidator = <T = unknown>(name: string): ValidateFunction<T> => {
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

  return {
    responseValidator,
    parseResponse,
    componentValidator,
    parseSchema,
  };
};
