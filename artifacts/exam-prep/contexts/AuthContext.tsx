import React from "react";
import { useUser, useAuth as useClerkAuth } from "@clerk/expo";

export type AppUser = {
  username: string;
  email: string;
  isAdmin: boolean;
};

export function useAuth() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerkAuth();

  return {
    user: user
      ? ({
          username:
            user.firstName && user.lastName
              ? `${user.firstName} ${user.lastName}`.trim()
              : (user.firstName ?? user.emailAddresses[0]?.emailAddress?.split("@")[0] ?? "User"),
          email: user.emailAddresses[0]?.emailAddress ?? "",
          isAdmin: (user.publicMetadata as Record<string, unknown>)?.isAdmin === true,
        } satisfies AppUser)
      : null,
    isLoaded,
    logout: () => signOut(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
