"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useThemeMode } from "@novacore-ecosystem/frontend-next/client";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/cn";

const OPTIONS = [
    { mode: "light", icon: Sun },
    { mode: "dark", icon: Moon },
    { mode: "system", icon: Monitor },
] as const;

/**
 * Three-way switch between light, dark and system theme
 */
export function ThemeModeToggle({ className }: { className?: string }) {
    const { mode, setMode } = useThemeMode();
    const { t } = useTranslation();

    return (
        <div
            role="radiogroup"
            className={cn(
                "inline-flex gap-0.5 rounded-md border p-0.5",
                className)}
        >
            {OPTIONS.map(option => (
                <button
                    key={option.mode}
                    type="button"
                    role="radio"
                    aria-checked={mode === option.mode}
                    aria-label={t(`theme.${option.mode}`)}
                    title={t(`theme.${option.mode}`)}
                    onClick={() => setMode(option.mode)}
                    className={cn(
                        "rounded p-1.5 text-muted-foreground transition-colors hover:text-foreground",
                        mode === option.mode &&
                            "bg-accent text-accent-foreground")}
                >
                    <option.icon className="h-4 w-4" />
                </button>
            ))}
        </div>
    );
}
