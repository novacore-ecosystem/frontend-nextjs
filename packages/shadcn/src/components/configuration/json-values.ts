import type { JsonObject } from "./types";

export function isJsonObject(value: unknown): value is JsonObject {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseJsonObject(text: string): JsonObject | null {
    try {
        const value: unknown = JSON.parse(text);
        return isJsonObject(value) ? value : null;
    } catch {
        return null;
    }
}

export function getPath(source: JsonObject, path: string): unknown {
    const keys = path.split(".");
    return keys.reduce<unknown>(
        (value, key) => (isJsonObject(value) ? value[key] : undefined),
        source);
}

/**
 * Returns a copy with the value set; `undefined` removes the key and any parent left empty
 */
export function setPath(
    source: JsonObject,
    path: string,
    value: unknown): JsonObject {
    const [key, ...rest] = path.split(".");
    const current = source[key];
    const parent = isJsonObject(current) ? current : {};
    const childPath = rest.join(".");
    const child = childPath ? setPath(parent, childPath, value) : value;

    const isEmptyParent =
        rest.length > 0 && Object.keys(child as JsonObject).length === 0;
    const next = { ...source };
    if (child === undefined || isEmptyParent) delete next[key];
    else next[key] = child;
    return next;
}

/**
 * Turns a nested dictionary into dot-separated keys
 */
export function flattenDictionary(
    source: JsonObject,
    prefix = ""): Record<string, string> {
    const entries = Object.entries(source).flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        if (!isJsonObject(value)) return [[path, String(value ?? "")]];
        const nested = flattenDictionary(value, path);
        return Object.entries(nested);
    });
    return Object.fromEntries(entries);
}

export function unflattenDictionary(flat: Record<string, string>): JsonObject {
    const entries = Object.entries(flat);
    return entries.reduce<JsonObject>(
        (result, [path, value]) => setPath(result, path, value),
        {});
}

/**
 * Compares two JSON values regardless of key order
 */
export function isSameJson(left: unknown, right: unknown): boolean {
    if (left === right) return true;

    if (Array.isArray(left) && Array.isArray(right)) {
        const sameLength = left.length === right.length;
        return sameLength && left.every((x, i) => isSameJson(x, right[i]));
    }
    if (!isJsonObject(left) || !isJsonObject(right)) return false;

    const keys = Object.keys(left);
    const sameSize = keys.length === Object.keys(right).length;
    return (
        sameSize &&
        keys.every(key => key in right && isSameJson(left[key], right[key]))
    );
}
