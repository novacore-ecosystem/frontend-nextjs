"use client";

import {
    PermissionAssignment,
    type PermissionAssignmentProps,
} from "./permission-assignment";

export interface RolePermissionAssignmentProps extends Omit<
    PermissionAssignmentProps,
    "subjectType" | "subjectId"
> {
    roleId: string;
}

/**
 * `<PermissionAssignment subjectType="role" />` sugar
 */
export function RolePermissionAssignment({
    roleId,
    ...props
}: RolePermissionAssignmentProps) {
    return (
        <PermissionAssignment
            subjectType="role"
            subjectId={roleId}
            {...props}
        />
    );
}
