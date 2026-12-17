// Theme
export * from "./theme";

// i18n
export {
    I18nProvider,
    useI18nContext,
    useTranslation,
    BUILTIN_TRANSLATIONS,
    type I18nProviderProps,
    type I18nContextValue,
    type BuiltinTranslationKey,
} from "./i18n";

// Hooks
export { usePersistentState } from "./hooks/use-persistent-state";
export { useDebouncedValue } from "./hooks/use-debounced-value";
export {
    useDebouncedCallback,
    type DebouncedCallback,
} from "./hooks/use-debounced-callback";

// Primitive UI
export {
    Button,
    type ButtonProps,
    type ButtonVariant,
    type ButtonSize,
} from "./components/ui/button";
export { Input, type InputProps } from "./components/ui/input";
export { Textarea, type TextareaProps } from "./components/ui/textarea";
export { Label, type LabelProps } from "./components/ui/label";
export {
    Badge,
    type BadgeProps,
    type BadgeVariant,
} from "./components/ui/badge";
export { Avatar, type AvatarProps } from "./components/ui/avatar";
export {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
    CardFooter,
} from "./components/ui/card";
export {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogHeader,
    DialogFooter,
    DialogTitle,
    DialogDescription,
    DialogClose,
} from "./components/ui/dialog";
export { Popover, type PopoverProps } from "./components/ui/popover";
export {
    Tooltip,
    TooltipProvider,
    type TooltipProps,
} from "./components/ui/tooltip";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs";
export { Separator, type SeparatorProps } from "./components/ui/separator";
export { Skeleton } from "./components/ui/skeleton";
export { Checkbox, type CheckboxProps } from "./components/ui/checkbox";
export { Switch, type SwitchProps } from "./components/ui/switch";
export {
    Select,
    type SelectProps,
    type SelectOption,
} from "./components/ui/select";
export {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuCheckboxItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuGroup,
} from "./components/ui/dropdown-menu";
export {
    Sheet,
    SheetTrigger,
    SheetClose,
    SheetContent,
    SheetHeader,
    SheetFooter,
    SheetTitle,
    SheetDescription,
    type SheetProps,
    type SheetContentProps,
    type SheetSide,
    type SheetContentSize,
} from "./components/ui/sheet";
export { ScrollArea, type ScrollAreaProps } from "./components/ui/scroll-area";
export {
    Collapsible,
    CollapsibleTrigger,
    CollapsibleContent,
} from "./components/ui/collapsible";
export {
    Command,
    CommandDialog,
    CommandInput,
    CommandList,
    CommandEmpty,
    CommandGroup,
    CommandItem,
    CommandSeparator,
    CommandShortcut,
    type CommandDialogProps,
} from "./components/ui/command";
export {
    Breadcrumb,
    BreadcrumbList,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbPage,
    BreadcrumbSeparator,
    BreadcrumbEllipsis,
    type BreadcrumbLinkProps,
} from "./components/ui/breadcrumb";

// Composed
export {
    SearchInput,
    type SearchInputProps,
} from "./components/composed/search-input";
export {
    PasswordInput,
    type PasswordInputProps,
} from "./components/composed/password-input";
export {
    FormField,
    FormSection,
    FormActions,
    type FormFieldProps,
} from "./components/composed/form-field";
export {
    ConfirmDialog,
    type ConfirmDialogProps,
} from "./components/composed/confirm-dialog";
export {
    FilterToolbar,
    type FilterToolbarProps,
} from "./components/composed/filter-toolbar";
export {
    Pagination,
    type PaginationProps,
    type PaginationState,
} from "./components/composed/pagination";
export {
    AdvancedFilter,
    type AdvancedFilterProps,
    type FilterFieldConfig,
    type FilterFieldType,
} from "./components/composed/advanced-filter";
export {
    AdvancedSort,
    type AdvancedSortProps,
    type SortFieldConfig,
} from "./components/composed/advanced-sort";
export {
    ColumnVisibility,
    type ColumnVisibilityProps,
    type ColumnVisibilityColumn,
} from "./components/composed/column-visibility";
export {
    AboutDialog,
    type AboutDialogProps,
    type AboutDialogLink,
} from "./components/composed/about-dialog";
export {
    LocaleSwitcher,
    type LocaleSwitcherProps,
    type LocaleOption,
} from "./components/composed/locale-switcher";

// Admin
export {
    AdminLayout,
    AdminSidebarToggle,
    AdminSidebarCollapseToggle,
    useAdminLayout,
    type AdminLayoutProps,
} from "./components/admin/admin-layout";
export {
    AdminSidebar,
    type AdminSidebarProps,
} from "./components/admin/admin-sidebar";
export type {
    NavigationItem,
    NavigationGroup,
    NavigationItemRenderer,
    NavigationItemRenderProps,
    ApplicationDefinition,
} from "./components/admin/nav-types";
export {
    AdminHeader,
    type AdminHeaderProps,
} from "./components/admin/admin-header";
export {
    ApplicationSwitcher,
    type ApplicationSwitcherProps,
} from "./components/admin/application-switcher";
export {
    CommandPalette,
    useCommandPalette,
    type CommandPaletteProps,
    type CommandPaletteAction,
} from "./components/admin/command-palette";
export {
    AdminPage,
    PageContainer,
    PageSection,
    PageHeader,
    Toolbar,
    ContentPanel,
    type PageHeaderProps,
} from "./components/admin/page";
export {
    AdminBreadcrumb,
    type AdminBreadcrumbItem,
    type AdminBreadcrumbProps,
} from "./components/admin/breadcrumb";
export { HowTo, type HowToProps } from "./components/admin/how-to";
export {
    UserProfile,
    type UserProfileProps,
    type UserProfileUser,
    type UserProfileMenuItem,
} from "./components/admin/user-profile";
export {
    EmptyState,
    LoadingState,
    ErrorState,
    SkeletonList,
} from "./components/admin/states";
export {
    StatusBadge,
    type StatusBadgeProps,
    type StatusTone,
} from "./components/admin/status-badge";
export {
    StatCard,
    StatCardRow,
    type StatCardProps,
    type StatCardRowProps,
    type StatCardTone,
    type StatCardTrend,
} from "./components/admin/stat-card";
export {
    DataFreshness,
    useDataFreshness,
    type DataFreshnessProps,
    type DataFreshnessState,
} from "./components/admin/data-freshness";
export {
    RelativeTime,
    type RelativeTimeProps,
    type RelativeTimeMode,
} from "./components/admin/relative-time";
export {
    PermissionProvider,
    usePermissionContext,
    type PermissionProviderProps,
} from "./components/admin/permission-provider";
export {
    usePermission,
    type UsePermissionResult,
} from "./components/admin/use-permission";
export {
    PermissionGate,
    type PermissionGateProps,
} from "./components/admin/permission-gate";
export {
    PermissionBoundary,
    type PermissionBoundaryProps,
} from "./components/admin/permission-boundary";
export {
    PermissionButton,
    type PermissionButtonProps,
} from "./components/admin/permission-button";
export {
    AccessDenied,
    type AccessDeniedProps,
} from "./components/admin/access-denied";
export {
    DataTable,
    fromPaginatedResult,
    type DataTableProps,
    type DataTableColumn,
    type DataTableSortState,
    type DataTableSortDirection,
    type DataTablePaginationState,
} from "./components/admin/data-table";

// Access Control
export {
    AccessControlProvider,
    useAccessControlServices,
    useAccessControlService,
    requireAccessControlService,
    type AccessControlProviderProps,
} from "./components/access-control/access-control-provider";
export { AccessControlPermissions } from "./components/access-control/access-control-permissions";
export type {
    AccessControlServices,
    AccessControlSubjectType,
    AssignedPermissions,
    AssignmentMutation,
    AuditLogChangeDetail,
    AuditLogChangeItem,
    AuditLogEntry,
    AuditLogService,
    EffectivePermission,
    EffectivePermissionSource,
    EntitlementStatus,
    PermissionAssignmentService,
    PermissionDefinition,
    PermissionGroup,
    PermissionRecord,
    PermissionUiStatus,
    PositionInput,
    PositionRecord,
    PositionService,
    PositionTreeNode,
    RoleAssignableSubjectType,
    RoleAssignmentService,
    RoleInput,
    RoleRecord,
    RoleService,
    SubjectDetail,
    SubjectDetailField,
    SubjectOption,
    SubjectSearchProvider,
    TenantEntitlementState,
} from "./components/access-control/types";
export {
    annotateEntitlement,
    derivePermissionCategory,
    deriveUnavailablePermissionIds,
    matchesPermissionSearch,
    resolveNormalizedPermissionCatalog,
    resolvePermissionCatalog,
    type NormalizedPermissionCatalog,
} from "./components/access-control/permission-utils";
export { usePermissionCatalog } from "./components/access-control/use-permission-catalog";
export {
    TenantEntitlementProvider,
    useTenantEntitlement,
    type TenantEntitlementProviderProps,
} from "./components/access-control/tenant-entitlement-provider";
export {
    PermissionTree,
    PermissionDisabledIndicator,
    PermissionEntitlementIndicator,
    PermissionInheritanceIndicator,
    type PermissionTreeProps,
} from "./components/access-control/permission-tree";
export {
    PermissionAssignment,
    type PermissionAssignmentProps,
} from "./components/access-control/permission-assignment";
export {
    RolePermissionAssignment,
    type RolePermissionAssignmentProps,
} from "./components/access-control/role-permission-assignment";
export {
    PositionPermissionAssignment,
    type PositionPermissionAssignmentProps,
} from "./components/access-control/position-permission-assignment";
export {
    RoleAssignment,
    type RoleAssignmentProps,
} from "./components/access-control/role-assignment";
export {
    PositionRoleAssignment,
    type PositionRoleAssignmentProps,
} from "./components/access-control/position-role-assignment";
export {
    UserRoleAssignment,
    type UserRoleAssignmentProps,
} from "./components/access-control/user-role-assignment";
export {
    EffectivePermissions,
    type EffectivePermissionsProps,
} from "./components/access-control/effective-permissions";
export {
    PermissionAuditHistory,
    type PermissionAuditHistoryProps,
} from "./components/access-control/permission-audit-history";
export {
    PermissionAuditDialog,
    type PermissionAuditDialogProps,
} from "./components/access-control/permission-audit-dialog";
export {
    UserAuthorizationDetail,
    type UserAuthorizationDetailProps,
} from "./components/access-control/user-authorization-detail";
export {
    PositionHierarchy,
    flattenPositionTree,
    collectDescendantIds,
    findPositionNode,
    buildPositionTree,
    type PositionHierarchyProps,
} from "./components/access-control/position-hierarchy";
export {
    PositionSelector,
    type PositionSelectorProps,
} from "./components/access-control/position-selector";
export {
    PermissionManagement,
    type PermissionManagementProps,
} from "./components/access-control/permission-management";
export {
    RoleManagement,
    type RoleManagementProps,
} from "./components/access-control/role-management";
export {
    RoleEditorPage,
    type RoleEditorPageProps,
} from "./components/access-control/role-editor-page";
export {
    PositionManagement,
    type PositionManagementProps,
} from "./components/access-control/position-management";
export {
    UserPermissionAssignment,
    type UserPermissionAssignmentProps,
    type UserPermissionAssignmentFilterRenderProps,
} from "./components/access-control/user-permission-assignment";
export {
    SubjectQuickReviewDialog,
    type SubjectQuickReviewDialogProps,
} from "./components/access-control/subject-quick-review-dialog";
export {
    createAccessControlNavigation,
    useAccessControlNavigation,
    type AccessControlNavigationOptions,
} from "./components/access-control/navigation";

// Notifications
export {
    NotificationBell,
    type NotificationBellProps,
} from "./components/notifications/notification-bell";
export {
    NotificationItemContent,
    type NotificationItemContentProps,
} from "./components/notifications/notification-item-content";
export type {
    NotificationItem,
    NotificationRenderComponentProps,
    NotificationRenderRegistry,
    NotificationStatus,
    NotificationTypeRenderConfig,
} from "./components/notifications/types";
export {
    useNotifications,
    type NotificationRealtimeHub,
    type UseNotificationsOptions,
    type UseNotificationsResult,
} from "./components/notifications/use-notifications";

// Auth
export {
    useAuth,
    type UseAuthOptions,
    type UseAuthResult,
} from "./components/auth/use-auth";

// User Profile
export {
    UserProfileProvider,
    useUserProfileService,
    type UserProfileProviderProps,
} from "./components/user-profile/user-profile-provider";
export { UserProfilePage } from "./components/user-profile/UserProfilePage";
export type {
    UserProfileData,
    UserProfileCapabilities,
    UserProfileUpdateInput,
    UserProfileService,
} from "./components/user-profile/types";
export {
    useUserProfile,
    type UseUserProfileOptions,
    type UseUserProfileResult,
} from "./components/user-profile/use-user-profile";

// Tenant
export { useTenantLoginConfiguration } from "./lib/tenant-login-config";
export {
    TenantSelector,
    type TenantSelectorProps,
} from "./components/tenant/TenantSelector";
export type {
    TenantOption,
    TenantDirectoryService,
} from "./components/tenant/types";

// Bootstrap
export {
    buildInitialAuthState,
    AUTH_COOKIE_NAMES,
    type InitialAuthState,
    type InitialAuthStateCookies,
} from "./lib/initial-auth-state";
export {
    BOOTSTRAP_VERSION_COOKIE_NAME,
    parseBootstrapVersionCookie,
    writeBootstrapVersionCookie,
    clearBootstrapVersionCookie,
} from "./lib/bootstrap-marker-cookie";
export {
    shouldFetchBootstrapOnServer,
    type BootstrapSsrDecisionInput,
} from "./lib/bootstrap-ssr";
export {
    useBootstrapRealtime,
    type BootstrapRealtimeHub,
    type UseBootstrapRealtimeOptions,
} from "./components/bootstrap/use-bootstrap-realtime";
export { createLocalStorageBootstrapStorage } from "./lib/bootstrap-local-storage";

// Utility
export { cn } from "./lib/cn";
