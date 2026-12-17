/**
 * Converts `#rrggbb` to the `h s% l%` form theme tokens use
 */
export function hexToHsl(hex: string): string {
    const [r, g, b] = [1, 3, 5].map(
        i => parseInt(hex.slice(i, i + 2), 16) / 255,
    );
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const l = (max + min) / 2;
    const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

    let sector = 0;
    if (delta !== 0) {
        if (max === r) sector = ((g - b) / delta) % 6;
        else if (max === g) sector = (b - r) / delta + 2;
        else sector = (r - g) / delta + 4;
    }
    const h = (sector * 60 + 360) % 360;

    const percent = (value: number) => `${round(value * 100)}%`;
    return `${round(h)} ${percent(s)} ${percent(l)}`;
}

/**
 * Converts `h s% l%` to `#rrggbb`, or null when the text has another form
 */
export function hslToHex(value: string): string | null {
    const match = value.trim().match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
    if (!match) return null;

    const [h, s, l] = match.slice(1).map(Number);
    const amount = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const channel = (n: number) => {
        const k = (n + h / 30) % 12;
        const level =
            l / 100 - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        const byte = Math.round(level * 255);
        return byte.toString(16).padStart(2, "0");
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function round(value: number): number {
    return Math.round(value * 10) / 10;
}
