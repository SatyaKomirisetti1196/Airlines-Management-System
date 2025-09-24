import { AppShell, Avatar, Menu, Text, UnstyledButton } from "@mantine/core";
import { type LoaderFunctionArgs, json } from "@remix-run/node";
import { Link, Outlet, useLocation } from "@remix-run/react";
import {
  ChevronDownIcon,
  GlobeIcon,
  LayersIcon,
  LogOutIcon,
  Plane,
  PlaneIcon,
  Users2Icon,
} from "lucide-react";
import { cn } from "~/utils/misc";

import { requireUserId, validateUserRole } from "~/lib/session.server";
import { UserRole } from "~/utils/enums";
import { useAuth } from "~/utils/hooks/use-auth";
import { getInitials } from "~/utils/misc";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await requireUserId(request);
  await validateUserRole(request, UserRole.ADMIN);
  return json({});
};

const navItems = [
  {
    icon: GlobeIcon,
    label: "Airlines",
    to: "/admin/airlines",
  },
  {
    icon: LayersIcon,
    label: "Airplane Models",
    to: "/admin/models",
  },
  {
    icon: PlaneIcon,
    label: "Flights",
    to: "/admin/flights",
  },
  {
    icon: Users2Icon,
    label: "Users",
    to: "/admin/users",
  },
];

function Sidebar() {
  const { user, signOut } = useAuth();
  const location = useLocation();

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-blue-900 to-blue-800">
      {/* Logo */}
      <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-white/10 backdrop-blur-sm">
          <Plane className="size-5 text-white" />
        </div>
        <div>
          <Text className="text-lg font-semibold text-white">AirControl</Text>
          <Text className="text-xs font-medium text-blue-100/80">Management System</Text>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const isActive =
            item.to === "/admin"
              ? location.pathname === "/admin"
              : location.pathname.startsWith(item.to);

          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors",
                isActive
                  ? "bg-white/10 text-white"
                  : "text-blue-100/80 hover:bg-white/5 hover:text-white",
              )}
            >
              <item.icon className="size-5" />
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>

      {/* User section */}
      <div className="border-t border-white/10 p-3">
        <Menu position="top-start" shadow="lg" width={200}>
          <Menu.Target>
            <UnstyledButton className="flex w-full items-center gap-3 rounded-lg px-3 py-2 hover:bg-white/5">
              <Avatar className="ring-2 ring-white/10" radius="xl" size="sm">
                {getInitials(user.name)}
              </Avatar>
              <div className="flex-1 text-left">
                <Text className="text-sm font-medium text-white">{user.name}</Text>
                <Text className="text-xs text-blue-100/80">{user.email}</Text>
              </div>
              <ChevronDownIcon className="text-blue-100/60" size={16} />
            </UnstyledButton>
          </Menu.Target>

          <Menu.Dropdown>
            <Menu.Item
              className="text-slate-700 hover:bg-slate-50"
              leftSection={<LogOutIcon size={14} />}
              onClick={() => signOut()}
            >
              Sign out
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  return (
    <AppShell
      navbar={{ width: 280, breakpoint: "sm" }}
      padding={0}
      styles={{
        main: {
          background: "transparent",
        },
      }}
    >
      <AppShell.Navbar>
        <Sidebar />
      </AppShell.Navbar>

      <AppShell.Main>
        {/* Background wrapper */}
        <div className="fixed inset-0 -z-10">
          {/* Gradient backgrounds */}
          <div className="absolute inset-0">
            <div className="absolute left-0 top-0 h-full w-1/2 bg-gradient-to-br from-blue-900/40 to-transparent" />
            <div className="absolute right-0 top-0 h-full w-1/2 bg-gradient-to-bl from-blue-800/40 to-transparent" />
          </div>

          {/* Pattern overlay */}
          <div className="absolute inset-0 opacity-30" />
        </div>

        {/* Fixed Content Card */}
        <div className="fixed inset-y-0 left-[280px] right-0 p-6">
          <div className="flex h-full flex-col rounded-3xl border-0 bg-gradient-to-br from-white/60 to-white/50 shadow-2xl backdrop-blur-xl">
            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto p-8 pt-6">
              <div className="relative">
                <Outlet />
              </div>
            </div>
          </div>
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
