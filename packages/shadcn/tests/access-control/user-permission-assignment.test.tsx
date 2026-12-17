import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { AccessControlProvider } from "../../src/components/access-control/access-control-provider";
import { UserPermissionAssignment } from "../../src/components/access-control/user-permission-assignment";
import {
    createMockServices,
    createMockSubjectProvider,
    MOCK_PERMISSIONS,
} from "./mocks";
import type {
    AuditLogService,
    RoleRecord,
    SubjectOption,
} from "../../src/components/access-control/types";

const SEED_USERS: SubjectOption[] = [
    {
        id: "user-1",
        displayName: "John Doe",
        secondaryText: "john@example.com",
    },
    {
        id: "user-2",
        displayName: "Jane Doe",
        secondaryText: "jane@example.com",
    },
    {
        id: "user-3",
        displayName: "David Smith",
        secondaryText: "david@example.com",
    },
];

const SEED_ROLES: RoleRecord[] = [
    { id: "role-1", name: "Order Manager", permissionCount: 2 },
];

function renderUserPermissionAssignment(options?: {
    assignments?: Record<string, string[]>;
    roleAssignments?: Record<string, string[]>;
    getDetailHref?: (id: string) => string;
}) {
    const services = createMockServices({
        roles: SEED_ROLES,
        assignments: options?.assignments,
        roleAssignments: options?.roleAssignments,
    });
    const subjectProvider = createMockSubjectProvider(SEED_USERS);
    render(
        <AccessControlProvider services={services}>
            <UserPermissionAssignment
                permissions={MOCK_PERMISSIONS}
                subjectProvider={subjectProvider}
                getDetailHref={options?.getDetailHref}
            />
        </AccessControlProvider>,
    );
    return { services };
}

function rowFor(name: string) {
    return screen.findByText(name).then(el => el.closest("tr")!);
}

describe("UserPermissionAssignment", () => {
    it("lists users from the subject provider and prompts for selection", async () => {
        renderUserPermissionAssignment();
        expect(await screen.findByText("John Doe")).toBeInTheDocument();
        expect(screen.getByText("Jane Doe")).toBeInTheDocument();
        expect(
            screen.getByText(
                "Select one or more users above to manage their authorization.",
            ),
        ).toBeInTheDocument();
    });

    it("search filters the user list", async () => {
        renderUserPermissionAssignment();
        await screen.findByText("John Doe");

        fireEvent.change(screen.getByPlaceholderText("Search users…"), {
            target: { value: "David" },
        });

        await waitFor(() =>
            expect(screen.queryByText("John Doe")).not.toBeInTheDocument(),
        );
        expect(screen.getByText("David Smith")).toBeInTheDocument();
    });

    it("selecting exactly one user shows Roles/Direct Permissions tabs, pre-checked with current state, plus a detail link", async () => {
        renderUserPermissionAssignment({
            assignments: { "user:user-1": ["order:view"] },
            roleAssignments: { "user:user-1": ["role-1"] },
            getDetailHref: id => `/access-control/user-permissions/${id}`,
        });
        const row = await rowFor("John Doe");

        fireEvent.click(within(row).getByRole("checkbox"));

        expect(await screen.findByText("1 selected")).toBeInTheDocument();
        // Roles tab is the default.
        const roleRow = (await screen.findByText("Order Manager")).closest(
            "tr",
        )!;
        expect(within(roleRow).getByRole("checkbox")).toBeChecked();

        fireEvent.mouseDown(
            screen.getByRole("tab", { name: "Direct Permissions" }),
        );
        expect(
            await screen.findByRole("checkbox", { name: /View orders/ }),
        ).toBeChecked();
        expect(
            screen.getByRole("checkbox", { name: /Manage orders/ }),
        ).not.toBeChecked();
        expect(
            screen.getByRole("button", { name: "Save changes" }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole("link", {
                name: "Open full authorization detail",
            }),
        ).toHaveAttribute("href", "/access-control/user-permissions/user-1");
    });

    it("selecting multiple users switches to a combined bulk Roles+Direct Permissions grant, additive for both", async () => {
        const { services } = renderUserPermissionAssignment({
            assignments: { "user:user-1": ["order:view"] },
        });
        const rowA = await rowFor("John Doe");
        const rowB = await rowFor("Jane Doe");

        fireEvent.click(within(rowA).getByRole("checkbox"));
        fireEvent.click(within(rowB).getByRole("checkbox"));

        expect(await screen.findByText("2 selected")).toBeInTheDocument();
        expect(
            screen.getByText("Update authorization for 2 users"),
        ).toBeInTheDocument();

        const applyButton = screen.getByRole("button", { name: "Apply" });
        expect(applyButton).toBeDisabled();

        // Check a role in the (default) Roles tab.
        const roleRow = (await screen.findByText("Order Manager")).closest(
            "tr",
        )!;
        fireEvent.click(within(roleRow).getByRole("checkbox"));
        expect(applyButton).toBeEnabled();

        // Check a direct permission too.
        fireEvent.mouseDown(
            screen.getByRole("tab", { name: "Direct Permissions" }),
        );
        fireEvent.click(
            await screen.findByRole("checkbox", { name: /Manage orders/ }),
        );

        fireEvent.click(applyButton);
        const dialog = await screen.findByRole("dialog");
        expect(
            within(dialog).getByText(
                /grants 1 permission\(s\) and 1 role\(s\) to 2 user\(s\)/i,
            ),
        ).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));

        await waitFor(async () => {
            // user-1 already had order:view — the grant must be additive, keeping it alongside the new order:manage.
            const userOne = await services.assignments.getAssignedPermissions(
                "user",
                "user-1",
            );
            expect(new Set(userOne.permissionIds)).toEqual(
                new Set(["order:view", "order:manage"]),
            );
            const userOneRoles =
                await services.roleAssignments.getAssignedRoleIds(
                    "user",
                    "user-1",
                );
            expect(userOneRoles).toEqual(["role-1"]);
        });
        await waitFor(async () => {
            const userTwo = await services.assignments.getAssignedPermissions(
                "user",
                "user-2",
            );
            expect(userTwo.permissionIds).toEqual(["order:manage"]);
            const userTwoRoles =
                await services.roleAssignments.getAssignedRoleIds(
                    "user",
                    "user-2",
                );
            expect(userTwoRoles).toEqual(["role-1"]);
        });
        expect(
            await screen.findByText("Roles and permissions updated."),
        ).toBeInTheDocument();
    });

    it("bulk Revoke mode removes one chosen permission only from selected users who currently hold it", async () => {
        const { services } = renderUserPermissionAssignment({
            assignments: {
                "user:user-1": ["order:view", "order:manage"],
                "user:user-2": ["order:manage"],
            },
        });
        const rowA = await rowFor("John Doe");
        const rowB = await rowFor("Jane Doe");
        fireEvent.click(within(rowA).getByRole("checkbox"));
        fireEvent.click(within(rowB).getByRole("checkbox"));
        await screen.findByText("2 selected");

        // Switch from the default Grant mode into Revoke.
        fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
        expect(
            screen.getByText(/Choose one permission to remove/),
        ).toBeInTheDocument();

        const permissionRow = (await screen.findByText("View orders")).closest(
            "tr",
        )!;
        fireEvent.click(within(permissionRow).getByRole("checkbox"));

        const triggerButton = screen.getByRole("button", {
            name: "Revoke permission",
        });
        expect(triggerButton).toBeEnabled();
        fireEvent.click(triggerButton);

        const dialog = await screen.findByRole("dialog");
        expect(
            within(dialog).getByText(
                /revokes "View orders" from any of the 2 selected/i,
            ),
        ).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));

        await waitFor(async () => {
            // user-1 held "order:view" -> revoked, but its unrelated "order:manage" grant survives untouched.
            const userOne = await services.assignments.getAssignedPermissions(
                "user",
                "user-1",
            );
            expect(userOne.permissionIds).toEqual(["order:manage"]);
        });
        // user-2 never held "order:view" -> left completely alone, not force-revoked.
        const userTwo = await services.assignments.getAssignedPermissions(
            "user",
            "user-2",
        );
        expect(userTwo.permissionIds).toEqual(["order:manage"]);

        expect(
            await screen.findByText("Permission revoked where held."),
        ).toBeInTheDocument();
    });

    it("Clear selection returns to the prompt state", async () => {
        renderUserPermissionAssignment();
        const row = await rowFor("John Doe");
        fireEvent.click(within(row).getByRole("checkbox"));
        await screen.findByText("1 selected");

        fireEvent.click(
            screen.getByRole("button", { name: "Clear selection" }),
        );

        expect(screen.queryByText("1 selected")).not.toBeInTheDocument();
        expect(
            screen.getByText(
                "Select one or more users above to manage their authorization.",
            ),
        ).toBeInTheDocument();
    });

    it("the list shows the subject's optional Roles/Permissions summary when the adapter supplies it, and — otherwise", async () => {
        // A dedicated fixture (not the shared SEED_USERS/SEED_ROLES) — the role name here must stay
        // unique to this test so it can't collide with the "Order Manager" role row rendered by the
        // bulk-selection tests elsewhere in this file.
        const usersWithSummary: SubjectOption[] = [
            {
                id: "user-1",
                displayName: "Alice Summary",
                secondaryText: "alice@example.com",
                roleNames: ["Support Lead"],
                totalPermissionCount: 3,
                directPermissionCount: 1,
                rolePermissionCount: 2,
            },
            {
                id: "user-2",
                displayName: "Bob NoSummary",
                secondaryText: "bob@example.com",
            },
        ];
        const services = createMockServices({ roles: SEED_ROLES });
        const subjectProvider = createMockSubjectProvider(usersWithSummary);
        render(
            <AccessControlProvider services={services}>
                <UserPermissionAssignment
                    permissions={MOCK_PERMISSIONS}
                    subjectProvider={subjectProvider}
                />
            </AccessControlProvider>,
        );

        const rowWithData = await rowFor("Alice Summary");
        expect(
            within(rowWithData).getByText("Support Lead"),
        ).toBeInTheDocument();
        expect(within(rowWithData).getByText("3")).toBeInTheDocument();
        expect(
            within(rowWithData).getByText("1 direct · 2 from roles"),
        ).toBeInTheDocument();

        const rowWithoutData = await rowFor("Bob NoSummary");
        // Roles column and Permissions column both degrade to "—" rather than a fabricated 0.
        expect(
            within(rowWithoutData).getAllByText("—").length,
        ).toBeGreaterThanOrEqual(2);
    });

    it("the Quick review action opens a read-only popup with stat tiles and the subject's roles/direct permissions", async () => {
        renderUserPermissionAssignment({
            assignments: { "user:user-1": ["order:view"] },
            roleAssignments: { "user:user-1": ["role-1"] },
        });
        const row = await rowFor("John Doe");

        fireEvent.click(
            within(row).getByRole("button", { name: "Quick review" }),
        );

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("John Doe")).toBeInTheDocument();
        // Stat tiles: role count is resolved from the real fetch (1), the rest from SubjectOption's display-only fields.
        await waitFor(() =>
            expect(within(dialog).getAllByText("1").length).toBeGreaterThan(0),
        );
        expect(
            within(dialog).getByText("Permissions from roles"),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByText("Direct permissions"),
        ).toBeInTheDocument();
        expect(within(dialog).getByText("Order Manager")).toBeInTheDocument();

        // Two "Close"-named buttons exist (the dialog's built-in X control plus the explicit footer
        // button) — the footer one is rendered first in document order.
        fireEvent.click(
            within(dialog).getAllByRole("button", { name: "Close" })[0],
        );
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });

    it("the per-row Audit history action only renders when the AccessControlProvider was given an auditLogs service", async () => {
        const baseServices = createMockServices({ roles: SEED_ROLES });
        const subjectProvider = createMockSubjectProvider(SEED_USERS);

        const { unmount } = render(
            <AccessControlProvider services={baseServices}>
                <UserPermissionAssignment
                    permissions={MOCK_PERMISSIONS}
                    subjectProvider={subjectProvider}
                />
            </AccessControlProvider>,
        );
        await screen.findByText("John Doe");
        expect(
            screen.queryByRole("button", { name: "View change history" }),
        ).not.toBeInTheDocument();
        unmount();

        const auditLogs: AuditLogService = {
            async list() {
                return {
                    items: [],
                    pageNumber: 1,
                    pageSize: 10,
                    totalCount: 0,
                    hasNextPage: false,
                    hasPreviousPage: false,
                    totalPages: 1,
                };
            },
            async getDetail() {
                return null;
            },
        };
        render(
            <AccessControlProvider services={{ ...baseServices, auditLogs }}>
                <UserPermissionAssignment
                    permissions={MOCK_PERMISSIONS}
                    subjectProvider={subjectProvider}
                />
            </AccessControlProvider>,
        );
        const row = await rowFor("John Doe");
        fireEvent.click(
            within(row).getByRole("button", { name: "View change history" }),
        );
        expect(
            await screen.findByText("Change history — John Doe"),
        ).toBeInTheDocument();
    });
});
