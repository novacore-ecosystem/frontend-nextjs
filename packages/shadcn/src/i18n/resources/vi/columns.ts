import type { columns as enColumns } from "../en/columns";

/** Vietnamese translation of `resources/en/columns.ts` */
export const columns = {
    trigger: "Cột",
    title: "Cột hiển thị",
    clear: "Xóa",
} as const satisfies typeof enColumns;
