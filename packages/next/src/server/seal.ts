const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
    let binary = "";
    bytes.forEach(byte => (binary += String.fromCharCode(byte)));
    return btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = new Uint8Array(binary.length);
    bytes.set(Array.from(binary, char => char.charCodeAt(0)));
    return bytes;
}

export interface Sealer {
    /** Encrypts a value into cookie-safe text */
    seal(value: unknown): Promise<string>;
    /** Decrypts sealed text, null when it was altered or made with another secret */
    open(text: string): Promise<unknown>;
}

/**
 * Creates AES-GCM sealing on Web Crypto, so it runs on Node and on the edge
 */
export function createSealer(secret: string): Sealer {
    if (secret.length < 32)
        throw new Error(
            "cookieSecret: use a random value of at least 32 characters",
        );

    let keyPromise: Promise<CryptoKey> | undefined;
    const getKey = async () => {
        keyPromise ??= (async () => {
            const digest = await crypto.subtle.digest(
                "SHA-256",
                encoder.encode(secret));
            return await crypto.subtle.importKey(
                "raw",
                digest,
                "AES-GCM",
                false,
                ["encrypt", "decrypt"]);
        })();
        return await keyPromise;
    };

    return {
        seal: async value => {
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const key = await getKey();
            const cipher = await crypto.subtle.encrypt(
                { name: "AES-GCM", iv },
                key,
                encoder.encode(JSON.stringify(value)));
            return `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(cipher))}`;
        },
        open: async text => {
            try {
                const [iv = "", data = ""] = text.split(".");
                const key = await getKey();
                const plain = await crypto.subtle.decrypt(
                    { name: "AES-GCM", iv: fromBase64Url(iv) },
                    key,
                    fromBase64Url(data));
                return JSON.parse(decoder.decode(plain));
            } catch {
                return null;
            }
        },
    };
}
