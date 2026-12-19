"use client";

import {
    AdminBreadcrumb,
    AdminPage,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    PageHeader,
    StatusBadge,
} from "@novacore-ecosystem/frontend-next-shadcn";
import { useRouter } from "next/navigation";
import { usePersona } from "../persona";

const stats = [
    { label: "Active users", value: "1,204" },
    { label: "Revenue", value: "$48,230" },
    { label: "Open tickets", value: "12" },
];

export default function DashboardPage() {
    const router = useRouter();
    const { setPersona } = usePersona();

    return (
        <AdminPage>
            <PageHeader
                title="Dashboard"
                description="Overview of playground metrics."
                status={<StatusBadge label="Live" tone="success" />}
                breadcrumb={
                    <AdminBreadcrumb
                        items={[
                            { label: "Admin", href: "/admin/dashboard" },
                            { label: "Dashboard" },
                        ]}
                    />
                }
                actions={
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            setPersona("viewer");
                            router.push("/admin/settings");
                        }}
                    >
                        Preview Settings as Viewer
                    </Button>
                }
            />
            <div className="grid gap-4 sm:grid-cols-3">
                {stats.map(stat => (
                    <Card key={stat.label}>
                        <CardHeader>
                            <CardDescription>{stat.label}</CardDescription>
                            <CardTitle className="text-2xl">
                                {stat.value}
                            </CardTitle>
                        </CardHeader>
                        <CardContent />
                    </Card>
                ))}
            </div>
        </AdminPage>
    );
}
