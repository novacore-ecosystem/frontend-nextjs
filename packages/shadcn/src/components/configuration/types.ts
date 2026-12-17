export type JsonObject = Record<string, unknown>;

export interface ConfigurationTarget {
    /** Number that grows with every saved change */
    revision: number | string;
    /** Settings stored for this scope only */
    settings: JsonObject;
    /** Languages that have stored content; null is the fallback */
    languages: readonly (string | null)[];
}

export interface ConfigurationResource {
    /** Configuration of the language */
    configuration: JsonObject;
    /** Text overrides of the language */
    dictionary: JsonObject;
}

/**
 * Data access of one editable scope
 */
export interface ConfigurationService {
    /**
     * Loads the scope
     */
    load(): Promise<ConfigurationTarget>;
    /**
     * Saves the given settings sections, leaving the others as they are
     */
    saveSettings(sections: JsonObject): Promise<void>;
    /**
     * Loads the content of a language; omit when it cannot be read
     */
    loadResource?(language: string | null): Promise<ConfigurationResource>;
    /**
     * Saves the given parts of a language, leaving the others as they are
     */
    saveResource(
        language: string | null,
        parts: Partial<ConfigurationResource>): Promise<void>;
    /**
     * Removes all content of a language
     */
    removeResource(language: string | null): Promise<void>;
}

export type ConfigurationFieldType =
    "text" | "url" | "color" | "boolean" | "select";

export interface ConfigurationFieldOption {
    /** Stored value */
    value: string;
    /** Translation key or plain text */
    label: string;
}

export interface ConfigurationField {
    /** Dot path inside the source document */
    path: string;
    /** Editor of the value */
    type: ConfigurationFieldType;
    /** Translation key or plain text */
    label: string;
    /** Translation key or plain text */
    description?: string;
    /** Choices of a select field */
    options?: readonly ConfigurationFieldOption[];
    /** Hint shown in an empty input */
    placeholder?: string;
}

export interface ConfigurationSection {
    /** Unique id, also used in the URL hash */
    id: string;
    /** Navigation group, a translation key or plain text */
    group: string;
    /** Translation key or plain text */
    title: string;
    /** Translation key or plain text */
    description?: string;
    /** Document the fields are stored in */
    source: "settings" | "configuration";
    /** Fields of the section */
    fields: readonly ConfigurationField[];
}
