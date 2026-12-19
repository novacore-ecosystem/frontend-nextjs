import type { CurrentUser } from "@novacore-ecosystem/frontend-foundation";

function decodePayload(token: string): Record<string, unknown> {
    try {
        const part = token.split(".")[1] ?? "";
        const binary = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
        const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        return {};
    }
}

function toList(value: unknown): string[] {
    if (value === undefined) return [];
    return (Array.isArray(value) ? value : [value]).map(String);
}

/**
 * Builds a user from token claims, for services that have no current-user endpoint
 */
export function userFromToken(token: string): CurrentUser {
    const claims = decodePayload(token);
    const keys = Object.keys(claims);
    const find = (suffix: string) => {
        const key = keys.find(x => x.toLowerCase().endsWith(suffix));
        return key ? claims[key] : undefined;
    };

    const username = String(find("/name") ?? claims.name ?? "");
    return {
        id: String(find("nameidentifier") ?? claims.sub ?? ""),
        username,
        displayName: username,
        avatarMediaId: null,
        email: String(find("emailaddress") ?? claims.email ?? ""),
        emailConfirmed: false,
        status: "",
        isProfileCompleted: true,
        isRoot: String(find("root") ?? "").toLowerCase() === "true",
        roles: toList(find("role")),
        permissions: toList(find("permission")),
    };
}
