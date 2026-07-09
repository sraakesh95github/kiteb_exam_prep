import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useAuth } from "@clerk/expo";
import { useGetSubscriptionStatus } from "@workspace/api-client-react";

type SubscriptionContextType = {
  isSubscribed: boolean;
  isLoading: boolean;
  refetch: () => void;
};

const SubscriptionContext = createContext<SubscriptionContextType>({
  isSubscribed: false,
  isLoading: true,
  refetch: () => {},
});

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { isSignedIn } = useAuth();

  const { data, isLoading, refetch } = useGetSubscriptionStatus({
    query: {
      queryKey: ["subscriptionStatus"],
      enabled: !!isSignedIn,
      staleTime: 60_000,
    },
  });

  return (
    <SubscriptionContext.Provider
      value={{
        isSubscribed: data?.active === true,
        isLoading: isLoading && !!isSignedIn,
        refetch,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  return useContext(SubscriptionContext);
}
