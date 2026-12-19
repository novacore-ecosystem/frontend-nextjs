import type { ApiResponse, HttpClient } from "@novacore-ecosystem/frontend-foundation";
import { parseJsonObject } from "./json-values";
import type {
    ConfigurationResource,
    ConfigurationService,
    ConfigurationTarget,
} from "./types";

type ConfigurationClient = Pick<
    HttpClient,
    "get" | "put" | "patch" | "delete"
>;

interface TargetDto {
    revision: number | string;
    settingsJson?: string | null;
    languages?: (string | null)[] | null;
}

/**
 * Data access for the configuration of an app
 */
export function createAppConfigurationService(
    client: ConfigurationClient,
    appId: string): ConfigurationService {
    return createService(client, `/admin/apps/${encodeURIComponent(appId)}`);
}

/**
 * Data access for the configuration a tenant overrides in an app
 */
export function createTenantAppConfigurationService(
    client: ConfigurationClient,
    tenantAppId: string): ConfigurationService {
    const id = encodeURIComponent(tenantAppId);
    return createService(client, `/admin/tenant-apps/${id}`);
}

function createService(
    client: ConfigurationClient,
    root: string): ConfigurationService {
    const resourceOptions = (language: string | null) => ({
        query: language ? { language } : {},
    });

    return {
        async load(): Promise<ConfigurationTarget> {
            const response = await client.get<ApiResponse<TargetDto>>(root);
            const dto = response.data as TargetDto;
            return {
                revision: dto.revision,
                settings: parseJsonObject(dto.settingsJson ?? "{}") ?? {},
                languages: dto.languages ?? [],
            };
        },
        async saveSettings(sections) {
            const writes = Object.entries(sections).map(([group, value]) => {
                const url = `${root}/settings/${encodeURIComponent(group)}`;
                const isEmpty = Object.keys(value as object).length === 0;
                return isEmpty ? client.delete(url) : client.patch(url, value);
            });
            await Promise.all(writes);
        },
        async saveResource(language, parts: Partial<ConfigurationResource>) {
            const body = {
                configurationJson:
                    parts.configuration && JSON.stringify(parts.configuration),
                dictionaryJson:
                    parts.dictionary && JSON.stringify(parts.dictionary),
            };
            await client.put(
                `${root}/resources`,
                body,
                resourceOptions(language));
        },
        async removeResource(language) {
            await client.delete(`${root}/resources`, resourceOptions(language));
        },
    };
}
