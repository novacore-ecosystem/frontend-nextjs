import type { Sealer } from "./seal";

export interface StoredToken {
    /** Raw token */
    value: string;
    /** Epoch milliseconds the token stops working */
    expiresAt: number;
}

export interface TokenSet {
    access?: StoredToken;
    refresh?: StoredToken;
}

export interface CookieWrite {
    /** Cookie name */
    name: string;
    /** Cookie value */
    value: string;
    /** Seconds to live, 0 deletes the cookie */
    maxAge: number;
}

export type CookieReader = (name: string) => string | undefined;

type Kind = "at" | "rt";

const CHUNK_SIZE = 3500;
const MAX_CHUNKS = 4;

export interface SessionCookies {
    /** Reads the tokens that are present, authentic and not expired */
    read(get: CookieReader): Promise<TokenSet>;
    /** Cookies that store the tokens, each expiring with its token */
    write(tokens: TokenSet): Promise<CookieWrite[]>;
    /** Cookies that remove the whole session */
    clear(): CookieWrite[];
}

/**
 * Creates the codec between a token set and session cookies
 *
 * @remarks
 * A sealed value is split into chunks because an access token carrying many permissions can pass the 4 KB cookie limit.
 */
export function createSessionCookies(
    prefix: string,
    sealer: Sealer,
    now: () => number = Date.now): SessionCookies {
    const nameOf = (kind: Kind, index: number) =>
        index === 0 ? `${prefix}.${kind}` : `${prefix}.${kind}.${index}`;

    const readOne = async (kind: Kind, get: CookieReader) => {
        const names = Array.from(
            { length: MAX_CHUNKS },
            (_, index) =>
                nameOf(kind, index));
        const text = names.map(name => get(name) ?? "").join("");
        if (!text) return undefined;

        const token = (await sealer.open(text)) as StoredToken | null;
        return token && token.expiresAt > now() ? token : undefined;
    };

    const clearOne = (kind: Kind, from: number): CookieWrite[] =>
        Array.from(
            { length: MAX_CHUNKS - from },
            (_, offset) => ({
                name: nameOf(kind, from + offset),
                value: "",
                maxAge: 0,
            }));

    const writeOne = async (kind: Kind, token?: StoredToken) => {
        if (!token) return clearOne(kind, 0);

        const sealed = await sealer.seal(token);
        const count = Math.ceil(sealed.length / CHUNK_SIZE);
        if (count > MAX_CHUNKS)
            throw new Error(
                `Token needs ${count} cookies, the limit is ${MAX_CHUNKS}`,
            );

        const maxAge = Math.max(
            1,
            Math.floor((token.expiresAt - now()) / 1000));
        const writes = Array.from(
            { length: count },
            (_, index) => ({
                name: nameOf(kind, index),
                value: sealed.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
                maxAge,
            }));
        return [...writes, ...clearOne(kind, count)];
    };

    return {
        read: async get => ({
            access: await readOne("at", get),
            refresh: await readOne("rt", get),
        }),
        write: async tokens => {
            const [access, refresh] = await Promise.all([
                writeOne("at", tokens.access),
                writeOne("rt", tokens.refresh),
            ]);
            return [...access, ...refresh];
        },
        clear: () => [...clearOne("at", 0), ...clearOne("rt", 0)],
    };
}
