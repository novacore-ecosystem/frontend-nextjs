import type {
    ConfigurationField,
    ConfigurationFieldOption,
    ConfigurationSection,
} from "./types";

function options(
    ...values: readonly string[]
): readonly ConfigurationFieldOption[] {
    return values.map(value => ({ value, label: value }));
}

const TIMING_OPTIONS: readonly ConfigurationFieldOption[] = [
    { value: "AtRegistration", label: "configuration.timing.atRegistration" },
    { value: "AfterSignIn", label: "configuration.timing.afterSignIn" },
];

function registrationFieldRules(name: string): readonly ConfigurationField[] {
    const path = `registration.fields.${name}`;
    const label = `configuration.fields.${name}`;
    return [
        {
            path: `${path}.required`,
            type: "boolean",
            label: `${label}Required`,
        },
        {
            path: `${path}.timing`,
            type: "select",
            label: `${label}Timing`,
            options: TIMING_OPTIONS,
        },
    ];
}

export const brandingSection: ConfigurationSection = {
    id: "branding",
    group: "configuration.groups.general",
    title: "configuration.sections.branding",
    description: "configuration.sections.brandingDescription",
    source: "settings",
    fields: [
        {
            path: "branding.businessName",
            type: "text",
            label: "configuration.fields.businessName",
        },
        {
            path: "branding.logoUrl",
            type: "url",
            label: "configuration.fields.logoUrl",
            placeholder: "https://",
        },
    ],
};

export const registrationSection: ConfigurationSection = {
    id: "registration",
    group: "configuration.groups.accounts",
    title: "configuration.sections.registration",
    description: "configuration.sections.registrationDescription",
    source: "settings",
    fields: [
        {
            path: "registration.requireApproval",
            type: "boolean",
            label: "configuration.fields.requireApproval",
            description: "configuration.fields.requireApprovalDescription",
        },
        ...registrationFieldRules("displayName"),
        ...registrationFieldRules("phone"),
    ],
};

export const themeSection: ConfigurationSection = {
    id: "theme",
    group: "configuration.groups.appearance",
    title: "configuration.sections.theme",
    description: "configuration.sections.themeDescription",
    source: "configuration",
    fields: [
        {
            path: "theme.base",
            type: "select",
            label: "configuration.fields.themeBase",
            options: options(
                "zinc",
                "slate",
                "gray",
                "neutral",
                "stone"),
        },
        {
            path: "theme.color",
            type: "select",
            label: "configuration.fields.themeColor",
            options: options(
                "blue",
                "green",
                "red",
                "orange",
                "violet",
                "rose",
                "yellow",
                "teal"),
        },
        {
            path: "theme.style",
            type: "select",
            label: "configuration.fields.themeStyle",
            options: options(
                "default",
                "modern",
                "soft",
                "compact",
                "minimal",
                "sharp"),
        },
        {
            path: "theme.radius",
            type: "select",
            label: "configuration.fields.themeRadius",
            options: options("none", "small", "medium", "large"),
        },
        {
            path: "theme.tokens.light.primary",
            type: "color",
            label: "configuration.fields.primaryLight",
        },
        {
            path: "theme.tokens.dark.primary",
            type: "color",
            label: "configuration.fields.primaryDark",
        },
    ],
};

export const defaultConfigurationSections: readonly ConfigurationSection[] = [
    brandingSection,
    registrationSection,
    themeSection,
];
