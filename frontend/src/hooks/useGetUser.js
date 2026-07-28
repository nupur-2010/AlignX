import { getUser } from "../lib/api.js";
import { useQuery } from "@tanstack/react-query";

export const useGetUser = () => {
  const authUser = useQuery({
    queryKey: ["authUser"],
    queryFn: getUser,
    retry: 1,
    retryDelay: 1000,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    networkMode: "online",
  });
  return {
    isLoading: authUser.isLoading,
    authUser: authUser.data?.data?.user,
  };
};
