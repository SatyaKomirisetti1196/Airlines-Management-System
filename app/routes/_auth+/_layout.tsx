import { Container } from "@mantine/core";
import { Outlet } from "@remix-run/react";
import type { LoaderFunction } from "@remix-run/node";
import { validateUserRole } from "~/lib/session.server";

export const loader: LoaderFunction = async ({ request }) => {
  await validateUserRole(request, null);
  return null;
};

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen">
      {/* Left Section - Hero Image */}
      <div className="relative hidden w-2/5 lg:block">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-900/90 to-blue-800/90" />
        <img
          src="https://plus.unsplash.com/premium_photo-1661952798931-14d398307ee2?w=800&auto=format&fit=crop&q=60&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8NXx8YWlycGxhbmUlMjB3aW5kb3d8ZW58MHx8MHx8fDA%3D"
          alt="Airplane view"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 flex flex-col items-start justify-center p-12">
          <h1 className="font-industrial mb-4 text-4xl font-bold text-white">
            Airlines Management System
          </h1>
          <p className="text-xl text-blue-100">
            Streamline your aviation operations with our comprehensive management solution
          </p>
          <div className="mt-8 flex gap-4">
            <div className="flex items-center gap-3 rounded-full bg-white/10 px-4 py-2">
              <div className="h-2 w-2 rounded-full bg-green-400" />
              <span className="text-sm text-white">500+ Airlines</span>
            </div>
            <div className="flex items-center gap-3 rounded-full bg-white/10 px-4 py-2">
              <div className="h-2 w-2 rounded-full bg-green-400" />
              <span className="text-sm text-white">99.9% Uptime</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Section - Content */}
      <div className="flex w-full lg:w-3/5">
        <div className="relative flex w-full items-center justify-center bg-slate-50 px-8">
          <div className="absolute inset-0 bg-grid-slate-100 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))]" />
          <div className="relative w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
