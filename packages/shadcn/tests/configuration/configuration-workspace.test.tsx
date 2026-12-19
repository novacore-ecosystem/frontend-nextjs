import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfigurationWorkspace } from "../../src/components/configuration/configuration-workspace";
import {
    hexToHsl,
    hslToHex,
} from "../../src/components/configuration/color-value";
import {
    flattenDictionary,
    getPath,
    isSameJson,
    setPath,
    unflattenDictionary,
} from "../../src/components/configuration/json-values";
import { createTenantAppConfigurationService } from "../../src/components/configuration/service";
import type {
    ConfigurationService,
    ConfigurationTarget,
} from "../../src/components/configuration/types";

function createService(
    target: Partial<ConfigurationTarget> = {},
    overrides: Partial<ConfigurationService> = {},
) {
    return {
        load: vi.fn(async () => ({
            revision: 3,
            settings: { branding: { businessName: "Acme" } },
            languages: [null, "vi"],
            ...target,
        })),
        saveSettings: vi.fn(async () => {}),
        saveResource: vi.fn(async () => {}),
        removeResource: vi.fn(async () => {}),
        ...overrides,
    };
}

async function open(service: ConfigurationService, readOnly = false) {
    render(<ConfigurationWorkspace service={service} readOnly={readOnly} />);
    await screen.findByRole("navigation");
}

function goTo(section: string) {
    fireEvent.click(screen.getByRole("button", { name: section }));
}

describe("json values", () => {
    it("reads and writes nested paths without mutating the source", () => {
        const source = { a: { b: 1 } };
        const next = setPath(source, "a.c", 2);

        expect(next).toEqual({ a: { b: 1, c: 2 } });
        expect(source).toEqual({ a: { b: 1 } });
        expect(getPath(next, "a.c")).toBe(2);
    });

    it("removes a parent that becomes empty", () => {
        expect(setPath({ a: { b: 1 }, x: 1 }, "a.b", undefined)).toEqual({
            x: 1,
        });
    });

    it("round-trips a dictionary", () => {
        const source = { auth: { title: "Hi" }, save: "Save" };
        const flat = flattenDictionary(source);

        expect(flat).toEqual({ "auth.title": "Hi", save: "Save" });
        expect(unflattenDictionary(flat)).toEqual(source);
    });

    it("compares regardless of key order", () => {
        expect(isSameJson({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true);
        expect(isSameJson({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    });
});

describe("color values", () => {
    it.each(["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"])(
        "round-trips %s",
        hex => {
            expect(hslToHex(hexToHsl(hex))).toBe(hex);
        },
    );

    it("rejects text in another form", () => {
        expect(hslToHex("red")).toBeNull();
    });
});

describe("configuration service", () => {
    it("unwraps the target and parses its settings", async () => {
        const client = {
            get: vi.fn(async () => ({
                data: {
                    revision: 7,
                    settingsJson: '{"branding":{"logoUrl":"x"}}',
                    languages: ["en"],
                },
            })),
            put: vi.fn(),
            delete: vi.fn(),
        };
        const service = createTenantAppConfigurationService(
            client as never,
            "t1",
        );

        await expect(service.load()).resolves.toEqual({
            revision: 7,
            settings: { branding: { logoUrl: "x" } },
            languages: ["en"],
        });
        expect(client.get).toHaveBeenCalledWith("/admin/tenant-apps/t1");
    });

    it("patches one group per request and drops an emptied group", async () => {
        const client = {
            get: vi.fn(),
            put: vi.fn(),
            patch: vi.fn(),
            delete: vi.fn(),
        };
        const service = createTenantAppConfigurationService(
            client as never,
            "t1",
        );

        await service.saveSettings({
            registration: { requireApproval: true },
            storage: {},
        });

        expect(client.patch).toHaveBeenCalledWith(
            "/admin/tenant-apps/t1/settings/registration",
            { requireApproval: true },
        );
        expect(client.delete).toHaveBeenCalledWith(
            "/admin/tenant-apps/t1/settings/storage",
        );
    });

    it("sends only the given parts of a language", async () => {
        const client = { get: vi.fn(), put: vi.fn(), delete: vi.fn() };
        const service = createTenantAppConfigurationService(
            client as never,
            "t1",
        );

        await service.saveResource("vi", { dictionary: { a: "b" } });

        expect(client.put).toHaveBeenCalledWith(
            "/admin/tenant-apps/t1/resources",
            {
                configurationJson: undefined,
                dictionaryJson: '{"a":"b"}',
            },
            { query: { language: "vi" } },
        );
    });
});

describe("ConfigurationWorkspace", () => {
    it("groups the sections and opens the first one", async () => {
        await open(createService());

        expect(screen.getByText("General")).toBeInTheDocument();
        expect(screen.getByText("Advanced")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Acme")).toBeInTheDocument();
        expect(screen.getByText("Revision 3")).toBeInTheDocument();
    });

    it("filters the navigation by field name", async () => {
        await open(createService());

        fireEvent.change(screen.getByPlaceholderText("Search settings"), {
            target: { value: "approval" },
        });

        expect(
            screen.getByRole("button", { name: "Registration" }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Theme" }),
        ).not.toBeInTheDocument();
    });

    it("saves only the settings section that changed", async () => {
        const service = createService({
            settings: {
                branding: { businessName: "Acme" },
                registration: { requireApproval: true },
            },
        });
        await open(service);

        fireEvent.change(screen.getByDisplayValue("Acme"), {
            target: { value: "Nova" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        await waitFor(() =>
            expect(service.saveSettings).toHaveBeenCalledWith({
                branding: { businessName: "Nova" },
            }),
        );
        expect(service.saveResource).not.toHaveBeenCalled();
    });

    it("discards the draft", async () => {
        await open(createService());

        fireEvent.change(screen.getByDisplayValue("Acme"), {
            target: { value: "Nova" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Discard" }));

        expect(screen.getByDisplayValue("Acme")).toBeInTheDocument();
        expect(screen.getByText("Revision 3")).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Save changes" }),
        ).not.toBeInTheDocument();
    });

    it("loads the content of the selected language", async () => {
        const loadResource = vi.fn(async () => ({
            configuration: {},
            dictionary: { auth: { title: "Xin chào" } },
        }));
        await open(createService({}, { loadResource }));

        goTo("Text overrides");
        goTo("vi");

        expect(await screen.findByDisplayValue("Xin chào")).toBeInTheDocument();
        expect(loadResource).toHaveBeenCalledWith("vi");
    });

    it("asks before replacing content that could not be loaded", async () => {
        const service = createService();
        await open(service);

        goTo("Raw configuration");
        fireEvent.change(
            screen.getByRole("textbox", { name: "Raw configuration" }),
            {
                target: { value: '{"a":1}' },
            },
        );
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        expect(
            await screen.findByText("Replace stored content?"),
        ).toBeInTheDocument();
        expect(service.saveResource).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "Replace" }));

        await waitFor(() =>
            expect(service.saveResource).toHaveBeenCalledWith(null, {
                configuration: { a: 1 },
            }),
        );
    });

    it("saves a new language without asking", async () => {
        const service = createService();
        await open(service);

        goTo("Text overrides");
        fireEvent.change(
            screen.getByRole("textbox", { name: "Add language" }),
            {
                target: { value: "ja" },
            },
        );
        goTo("Add language");
        fireEvent.change(screen.getByPlaceholderText(/New key/), {
            target: { value: "auth.title" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Add" }));
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        await waitFor(() =>
            expect(service.saveResource).toHaveBeenCalledWith("ja", {
                dictionary: { auth: { title: "" } },
            }),
        );
    });

    it("keeps what was saved on screen when it cannot be read back", async () => {
        const service = createService({ languages: [] });
        await open(service);

        goTo("Raw configuration");
        const editor = () =>
            screen.getByRole("textbox", { name: "Raw configuration" });
        fireEvent.change(editor(), { target: { value: '{"a":1}' } });
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Save changes" }),
            ).not.toBeInTheDocument(),
        );
        expect(editor()).toHaveValue('{"a":1}');
    });

    it("keeps invalid JSON out of the draft", async () => {
        await open(createService());

        goTo("Raw configuration");
        fireEvent.change(
            screen.getByRole("textbox", { name: "Raw configuration" }),
            {
                target: { value: "{" },
            },
        );

        expect(screen.getByRole("alert")).toHaveTextContent(
            "not a valid JSON object",
        );
        expect(
            screen.queryByRole("button", { name: "Save changes" }),
        ).not.toBeInTheDocument();
    });

    it("deletes a stored language only after confirmation", async () => {
        const service = createService();
        await open(service);

        goTo("Text overrides");
        goTo("vi");
        goTo("Delete this language");
        expect(service.removeResource).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "Delete" }));

        await waitFor(() =>
            expect(service.removeResource).toHaveBeenCalledWith("vi"),
        );
    });

    it("disables editing when read-only", async () => {
        await open(createService(), true);

        expect(screen.getByDisplayValue("Acme")).toBeDisabled();
    });

    it("offers a retry when loading fails", async () => {
        const service = createService();
        service.load.mockRejectedValueOnce(new Error("offline"));
        render(<ConfigurationWorkspace service={service} />);

        expect(await screen.findByText("offline")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByDisplayValue("Acme")).toBeInTheDocument();
    });
});
